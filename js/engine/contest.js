import {REGIONS, REGION_OF} from '../data/regions.js'
import {ownsFullSet} from './state.js'
// Contesting a rival's endorsement: spend cash and approval, then settle it with a dice-off

import { MATE_HOME_BONUS } from "../data/careers.js";
import { PROPERTIES, PROPERTY_MAP } from "../data/properties.js";
import {
  addLog,
  calculatePlayerEV,
  checkVictory,
  formatMoney,
  getApprovalTier,
  getFrontrunnerId,
  getPlayerById,
  recordEvSnapshot,
  getStateControl,
  getStateControlDetail,
  verb,
} from "./state.js";
import { getStoryIn, isMateHome, mateEffect, newsEffect } from "./modifiers.js";
import { isUnlocked } from "./opening.js";
import { addGrudge, trait } from "./personality.js";
import { announceStateWin, rollDice } from "./rules.js";

export const CONTEST_APPROVAL_COST = 2;
export const CONTEST_SHIELD_ROUNDS = 3; // rounds an endorsement is safe after being contested
const COST_MULTIPLIER = 2;

export function getContestCost(state, attacker, propertyId) {
  const { cost, state: code } = PROPERTY_MAP[propertyId];
  const discount = newsEffect(state, code, "contestCost", 1) * mateEffect(attacker, "contestCost", 1);
  return Math.round((cost * COST_MULTIPLIER * discount) / 5) * 5;
}

// Dice bonuses for both sides: approval, running mates and the news can help either, and buildings, bases, and home turf dig the defender in
export function getContestBonuses(state, attacker, propertyId) {
  const slot = state.ownership[propertyId];
  const owner = getPlayerById(state, slot.ownerId);
  const code = PROPERTY_MAP[propertyId].state;
  const scrutiny = getFrontrunnerId(state) === owner.id && attacker.id !== owner.id ? 1 : 0;
  const homeTurf = owner.homeState === code ? 1 : 0;
  const regional = player => state.options.tabletop &&
    REGIONS[REGION_OF[code]].states.filter(k=>getStateControl(state,k)===player.id).length>=3 ? 1 : 0;
  const ads = attacker.adsTarget===owner.id && attacker.adsTurn===state.turnCount ? 2 : 0;
  const shared = (player, side) =>
    regional(player) +
    getApprovalTier(player.approval).contest +
    mateEffect(player, side, 0) +
    (isMateHome(player, code) ? MATE_HOME_BONUS : 0) +
    newsEffect(state, code, side, 0);
  return {
    attack: shared(attacker, "attack") + scrutiny + ads,
    ads, regionalAttack:regional(attacker), regionalDefense:regional(owner),
    defense: (state.options.tabletop&&ownsFullSet(state,owner.id,PROPERTY_MAP[propertyId].setId)?1:0)+shared(owner, "defense") + (slot.hasHQ ? 5 : slot.centers) + (slot.militaryBase ? 1 : 0) + homeTurf,
    scrutiny: Boolean(scrutiny),
    homeTurf: Boolean(homeTurf),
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
  if (!isUnlocked(state, "contests")) return "Contests open in round 4.";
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
  const { state: code } = PROPERTY_MAP[propertyId];
  if (newsEffect(state, code, "frozen", false)) {
    return { ok: false, reason: `${getStoryIn(state, code).icon} Closed through round ${state.news.active.until}` };
  }
  const cost = getContestCost(state, player, propertyId);
  if (player.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}` };
  return { ok: true, cost };
}

export function getContestTargets(state, player) {
  return PROPERTIES.filter((p) => {
    const ownerId = state.ownership[p.id].ownerId;
    return ownerId && ownerId !== player.id;
  });
}

const STALL_OPEN_SHARE = 0.3; // at most this share of endorsements still open
const STALL_RESERVE = 500; // cash that must be left after paying for the contest
const STALL_MIN_ODDS = 0.4; // an even contest is about 44%, since ties go to the defender

// When buying has dried up and the player is flush, the contest most worth trying, or null.
// A win that reaches the target comes first, then votes gained plus votes taken from a rival.
export function suggestContest(state, player) {
  if (getContestBlock(state, player)) return null;
  const open = PROPERTIES.filter((p) => !state.ownership[p.id].ownerId).length;
  if (open > PROPERTIES.length * STALL_OPEN_SHARE) return null;
  const ev = calculatePlayerEV(state, player.id).ev;
  let best = null;
  for (const prop of getContestTargets(state, player)) {
    const check = canContest(state, player, prop.id);
    if (!check.ok || player.cash - check.cost < STALL_RESERVE) continue;
    const odds = getContestOdds(state, player, prop.id);
    if (odds < STALL_MIN_ODDS) continue;
    const ownerId = state.ownership[prop.id].ownerId;
    const change = previewContest(state, player, prop.id);
    const gain = change[player.id];
    if (gain <= 0) continue;
    const wins = ev + gain >= state.targetEV;
    const score = wins ? 1000 + odds : odds * (gain - Math.min(0, change[ownerId]) * 0.6);
    if (!best || score > best.score) best = { propertyId: prop.id, ownerId, cost: check.cost, odds, gain, wins, score };
  }
  return best;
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
    `⚔️ ${attacker.name} vs. ${defender.name} for ${prop.name}: ${attackTotal} to ${defenseTotal}. ${won ? `${attacker.name} ${verb(attacker, "takes", "take")} it!` : `${defender.name} ${verb(defender, "holds", "hold")} on.`}`,
    "contest"
  );
  let byTiebreaker = false;
  if (won) {
    const detail = getStateControlDetail(state, prop.state);
    if (detail.ownerId && detail.ownerId !== "mixed" && detail.ownerId !== controlBefore) {
      stateWinnerId = detail.ownerId;
      byTiebreaker = detail.byTiebreaker;
      announceStateWin(state, detail.ownerId, prop.state, byTiebreaker);
    }
    recordEvSnapshot(state);
    checkVictory(state);
  }
  // Losing an endorsement stings, and losing a whole state stings more
  addGrudge(defender, attacker.id, Math.round((won ? (stateWinnerId ? 3 : 2) : 1) * trait(defender, "grudge")));
  return {
    ok: true, won, propertyId, attackerId: attacker.id, defenderId: defender.id, cost: check.cost,
    attackDice, defenseDice, attack, defense, attackTotal, defenseTotal, stateWinnerId, byTiebreaker,
  };
}
