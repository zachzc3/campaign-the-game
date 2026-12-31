// Secret goals at work: dealing, progress, payouts, and how they steer bots

import { GOALS, GOAL_APPROVAL, GOAL_MAP, GOAL_SWAP_COST } from "../data/goals.js";
import { PROPERTY_MAP } from "../data/properties.js";
import { GOALS_ROUND } from "./opening.js";
import { addLog, calculatePlayerEV, formatMoney, getCompletedSets, getRegionStandings, getRoundsLeft, shuffle, verb } from "./state.js";

const OFFER_COUNT = 2;
const LAST_DEAL_ROUNDS = 3; // too late for a new goal once fewer rounds than this remain
const BOT_PATIENCE = 15; // rounds a bot sticks with a goal before swapping it

function facts(state, player) {
  return {
    player,
    statesWon: calculatePlayerEV(state, player.id).statesWon,
    regionsLed: getRegionStandings(state).filter((r) => r.leaderId === player.id).length,
    setsOwned: getCompletedSets(state, player.id).length,
  };
}

function measure(state, player, goal, base) {
  return goal.stat ? (player.stats?.[goal.stat] || 0) - base : goal.progress(facts(state, player));
}

const baseFor = (player, goal) => (goal.stat ? player.stats?.[goal.stat] || 0 : 0);

export function getGoal(player) {
  return GOAL_MAP[player?.goal?.id] || null;
}

export function getGoalProgress(state, player) {
  const goal = getGoal(player);
  return goal ? Math.min(goal.need, Math.max(0, measure(state, player, goal, player.goal.base))) : 0;
}

// Put two goals on the table. Skips any this player has finished, already meets, or can't do in this game.
export function dealGoals(state, player) {
  if (!state.options?.secretGoals || getRoundsLeft(state) < LAST_DEAL_ROUNDS) return [];
  const seen = new Set([...(player.goalsDone || []), player.goal?.id]);
  const open = GOALS.filter(
    (g) => !seen.has(g.id) && (!g.requires || state.options[g.requires]) && measure(state, player, g, baseFor(player, g)) < g.need
  );
  player.goalOffers = shuffle(open.map((g) => g.id)).slice(0, OFFER_COUNT);
  return player.goalOffers;
}

export function chooseGoal(state, player, goalId) {
  if (!player.goalOffers?.includes(goalId)) return { ok: false };
  player.goal = { id: goalId, base: baseFor(player, GOAL_MAP[goalId]), round: state.round };
  player.goalOffers = [];
  return { ok: true };
}

// Bots take whichever goal they're closer to finishing
export function aiChooseGoal(state, player) {
  const closeness = (id) => measure(state, player, GOAL_MAP[id], baseFor(player, GOAL_MAP[id])) / GOAL_MAP[id].need;
  const [best] = [...(player.goalOffers || [])].sort((a, b) => closeness(b) - closeness(a));
  if (best) chooseGoal(state, player, best);
}

export function canSwapGoal(state, player) {
  return Boolean(getGoal(player)) && player.cash >= GOAL_SWAP_COST && getRoundsLeft(state) >= LAST_DEAL_ROUNDS;
}

// Pay to trade in a goal for two new ones
export function swapGoal(state, player) {
  if (!canSwapGoal(state, player) || !dealGoals(state, player).length) return { ok: false };
  player.cash -= GOAL_SWAP_COST;
  state.donorBallPot += GOAL_SWAP_COST;
  player.goal = null;
  addLog(state, `🤫 ${player.name} ${verb(player, "pays", "pay")} ${formatMoney(GOAL_SWAP_COST)} to swap a secret goal.`, "special");
  return { ok: true };
}

// Guided play hands out the first goals a few rounds in. Bots choose now; humans pick from their offers.
export function dealOpeningGoals(state) {
  if (!state.options?.gradual || state.round !== GOALS_ROUND) return;
  for (const player of state.players) {
    if (player.out || getGoal(player)) continue;
    dealGoals(state, player);
    if (player.isAI) aiChooseGoal(state, player);
  }
}

// Pay out finished goals. Bots pick their next one here; humans get offers to choose from.
// Each finish lands in state.goalNews for the screen to announce.
export function checkGoals(state) {
  if (!state.options?.secretGoals || state.phase === "ended") return;
  for (const player of state.players) {
    const goal = getGoal(player);
    if (!goal) continue;
    if (getGoalProgress(state, player) >= goal.need) {
      player.cash += goal.cash;
      player.approval += GOAL_APPROVAL;
      player.goalsDone = [...(player.goalsDone || []), goal.id];
      player.goal = null;
      (state.goalNews ??= []).push({ playerId: player.id, goalId: goal.id });
      addLog(state, `🎯 ${player.name} ${verb(player, "finishes", "finish")} a secret goal: ${goal.name} (+${formatMoney(goal.cash)}, +${GOAL_APPROVAL} Approval)!`, "state_win");
      dealGoals(state, player);
    } else if (player.isAI && state.round - player.goal.round >= BOT_PATIENCE && player.cash > GOAL_SWAP_COST * 6) {
      swapGoal(state, player);
    }
    if (player.isAI) aiChooseGoal(state, player);
  }
}

// How a goal bends a bot's play, on top of its personality
export function goalTrait(player, name) {
  return getGoal(player)?.traits?.[name] ?? 1;
}

export function goalPull(state, player, propertyId) {
  const goal = getGoal(player);
  if (!goal?.wants) return 1;
  return goal.wants(PROPERTY_MAP[propertyId].state, { player, statesWon: calculatePlayerEV(state, player.id).statesWon }) ? 1.15 : 1;
}
