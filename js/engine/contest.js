// Contesting a rival's endorsement: spend cash and approval, then settle it with a dice-off

import { PROPERTIES, PROPERTY_MAP } from "../data/properties.js";
import {
  addLog,
  calculatePlayerEV,
  checkVictory,
  formatMoney,
  getApprovalTier,
  getPlayerById,
  recordEvSnapshot,
  getStateControl,
} from "./state.js";
import { addGrudge, trait } from "./personality.js";
import { announceStateWin, rollDice } from "./rules.js";

export const CONTEST_APPROVAL_COST = 2;
export const CONTEST_SHIELD_ROUNDS = 3; // rounds an endorsement is safe after being contested
const COST_MULTIPLIER = 2;

export function getContestCost(propertyId) {
  return Math.round((PROPERTY_MAP[propertyId].cost * COST_MULTIPLIER) / 5) * 5;
}

// Dice bonuses for both sides: approval helps each, and buildings and bases dig the defender in
export function getContestBonuses(state, attacker, propertyId) {
  const slot = state.ownership[propertyId];
  const owner = getPlayerById(state, slot.ownerId);
  return {
    attack: getApprovalTier(attacker.approval).contest,
    defense: getApprovalTier(owner.approval).contest + (slot.hasHQ ? 5 : slot.centers) + (slot.militaryBase ? 1 : 0),
  };
}

// Exact chance the attacker's 2d6 + bonus beats the defender's (ties go to the defender)
export function getContestOdds(state, attacker, propertyId) {
  const { attack, defense } = getContestBonuses(state, attacker, propertyId);
  const ways = (sum) => 6 - Math.abs(sum - 7);
  let wins = 0;
  for (let a = 2; a <= 12; a++) {
    for (let d = 2; d <= 12; d++) {
      if (a + attack > d + defense) wins += ways(a) * ways(d);
    }
  }
  return wins / 1296;
}

// EV each player would gain or lose if attacker took this endorsement
export function previewContest(state, attacker, propertyId) {
  const slot = state.ownership[propertyId];
  const ownerId = slot.ownerId;
  const evOf = () => Object.fromEntries(state.players.map((p) => [p.id, calculatePlayerEV(state, p.id).ev]));
  const before = evOf();
  slot.ownerId = attacker.id;
  const after = evOf();
  slot.ownerId = ownerId;
  return Object.fromEntries(state.players.map((p) => [p.id, after[p.id] - before[p.id]]));
}

// Reasons that block every contest this turn (null when the player may contest)
export function getContestBlock(state, player) {
  if (!state.options?.contests) return "Contests are turned off for this game.";
  if (state.phase !== "rolling") return "You can't contest right now.";
  if (state.options.homeStart ? player.firstLap : player.laps < 1) return "Complete your first lap to unlock contests.";
  if (player.inJail) return "You can't contest from jail.";
  if (player.contestedThisTurn) return "You already contested this turn.";
  return null;
}

export function canContest(state, player, propertyId) {
  const block = getContestBlock(state, player);
  if (block) return { ok: false, reason: block };
  const slot = state.ownership[propertyId];
  if (!slot?.ownerId || slot.ownerId === player.id) return { ok: false, reason: "Only rival endorsements can be contested." };
  if (slot.contestedRound && state.round - slot.contestedRound < CONTEST_SHIELD_ROUNDS) {
    return { ok: false, reason: `Safe until round ${slot.contestedRound + CONTEST_SHIELD_ROUNDS}` };
  }
  const cost = getContestCost(propertyId);
  if (player.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}` };
  return { ok: true, cost };
}

export function getContestTargets(state, player) {
  return PROPERTIES.filter((p) => {
    const ownerId = state.ownership[p.id].ownerId;
    return ownerId && ownerId !== player.id;
  });
}

export function contestProperty(state, playerId, propertyId) {
  const attacker = getPlayerById(state, playerId);
  const check = canContest(state, attacker, propertyId);
  if (!check.ok) return check;

  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  const defender = getPlayerById(state, slot.ownerId);
  const { attack, defense } = getContestBonuses(state, attacker, propertyId);
  const attackDice = rollDice();
  const defenseDice = rollDice();
  const attackTotal = attackDice[0] + attackDice[1] + attack;
  const defenseTotal = defenseDice[0] + defenseDice[1] + defense;
  const won = attackTotal > defenseTotal;

  attacker.cash -= check.cost;
  attacker.approval -= CONTEST_APPROVAL_COST;
  attacker.contestedThisTurn = true;
  slot.contestedRound = state.round;

  const controlBefore = getStateControl(state, prop.state);
  let stateWinnerId = null;
  if (won) {
    slot.ownerId = attacker.id;
    slot.centers = 0;
    slot.hasHQ = false;
    defender.approval += 1; // sympathy bump
    if (attacker.stats) attacker.stats.contestsWon = (attacker.stats.contestsWon || 0) + 1;
  }
  addLog(
    state,
    `⚔️ ${attacker.name} vs. ${defender.name} for ${prop.name}: ${attackTotal} to ${defenseTotal}. ${won ? `${attacker.name} takes it!` : `${defender.name} holds on.`}`,
    "contest"
  );
  if (won) {
    const control = getStateControl(state, prop.state);
    if (control && control !== "mixed" && control !== controlBefore) {
      stateWinnerId = control;
      announceStateWin(state, control, prop.state);
    }
    recordEvSnapshot(state);
    checkVictory(state);
  }
  // Losing an endorsement stings, and losing a whole state stings more
  addGrudge(defender, attacker.id, Math.round((won ? (stateWinnerId ? 3 : 2) : 1) * trait(defender, "grudge")));
  return {
    ok: true, won, propertyId, attackerId: attacker.id, defenderId: defender.id, cost: check.cost,
    attackDice, defenseDice, attack, defense, attackTotal, defenseTotal, stateWinnerId,
  };
}
