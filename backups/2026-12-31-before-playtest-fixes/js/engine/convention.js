// The convention: one night when every candidate picks a running mate, last place first

import { MATE_MAP, RUNNING_MATES } from "../data/careers.js";
import { STATES } from "../data/states.js";
import { mateEffect } from "./modifiers.js";
import { applyInstantCardEffect } from "./rules.js";
import { addLog, getPlayerById, getRoundsLeft, getStandings, shuffle } from "./state.js";

export const CONVENTION_ROUND = 16;
const EXTRA_CHOICES = 2; // so whoever picks last still has a choice

// Mates come from mid-sized states with a single endorsement, so their help there matters
const isMateState = ({ ev, propsRequired }) => propsRequired === 1 && ev >= 9;

export function roundsToConvention(state) {
  if (state.options?.runningMates === false || state.conventionHeld || state.round >= CONVENTION_ROUND) return null;
  return getRoundsLeft(state) > CONVENTION_ROUND - state.round ? CONVENTION_ROUND - state.round : null;
}

export function scheduleConvention(state) {
  if (state.options?.runningMates === false || state.conventionHeld || state.convention || state.round < CONVENTION_ROUND) return;
  // vpChosen: saves from before conventions, where some candidates already have a mate
  const order = getStandings(state).reverse().map((s) => s.p).filter((p) => !p.vpChosen).map((p) => p.id);
  const homes = shuffle(Object.keys(STATES).filter((code) => isMateState(STATES[code]) && !state.players.some((p) => p.homeState === code)));
  const mates = shuffle(RUNNING_MATES).slice(0, order.length + EXTRA_CHOICES);
  state.convention = { order, choices: mates.map((mate, i) => ({ id: mate.id, homeState: homes[i], takenBy: null })) };
  addLog(state, "🎪 Convention night! Everyone picks a running mate, starting with whoever is behind.", "state_win");
}

export function chooseMate(state, playerId, mateId) {
  const { convention } = state;
  const choice = convention?.choices.find((c) => c.id === mateId && !c.takenBy);
  if (!choice || convention.order[0] !== playerId) return { ok: false };
  const player = getPlayerById(state, playerId);
  const mate = MATE_MAP[mateId];
  choice.takenBy = playerId;
  convention.order.shift();
  player.vpId = mateId;
  player.vpChosen = true;
  player.ticket = { id: mateId, homeState: choice.homeState };
  addLog(state, `🤝 ${player.name} picks ${mate.name} of ${STATES[choice.homeState].name} as running mate. ${mate.perk} ${mate.drawback}`, "vp");
  if (mate.givesBases) player.hasMilitaryVP = true;
  applyInstantCardEffect(state, player, mate.now);
  return { ok: true };
}

export function closeConvention(state) {
  state.convention = null;
  state.conventionHeld = true;
}

export const getMate = (player) => MATE_MAP[player?.vpId] || null;
export const getDebateBonus = (player) => mateEffect(player, "debate", 0);
