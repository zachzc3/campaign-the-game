import {random} from "../random.js";
// Debates: every 10 rounds the candidates secretly bid cash on prep, then reveal together

import { trait } from "./personality.js";
import { goalTrait } from "./goals.js";
import { mateEffect } from "./modifiers.js";
import { addLog, calculatePlayerEV, formatMoney, getApprovalTier, getRoundsLeft, verb } from "./state.js";

export const DEBATE_EVERY = 10;
export const DEBATE_STEP = 25;
export const DEBATE_MAX_BID = 300;
export const DEBATE_WIN_APPROVAL = 5;
export const DEBATE_LAST_APPROVAL = -2;

export const DEBATE_TOPICS = [
  "Jobs and the Economy",
  "Health Care",
  "Education",
  "Energy and the Climate",
  "National Security",
  "Roads, Rail and Bridges",
  "Taxes and Spending",
  "Technology and Privacy",
];

export function isDebateRound(state) {
  return Boolean(state.options?.debates) && state.round > 1 && (state.round - 1) % DEBATE_EVERY === 0 && getRoundsLeft(state) > 1;
}

export function roundsToDebate(state) {
  if (!state.options?.debates) return null;
  const next = Math.floor((state.round - 1) / DEBATE_EVERY + 1) * DEBATE_EVERY + 1;
  return getRoundsLeft(state) - (next - state.round) > 1 ? next - state.round : null;
}

export function scheduleDebate(state) {
  const number = (state.round - 1) / DEBATE_EVERY;
  state.pendingDebate = { number, topic: DEBATE_TOPICS[Math.floor(random() * DEBATE_TOPICS.length)] };
  addLog(state, `🎤 Debate night! Tonight's topic: ${state.pendingDebate.topic}.`, "state_win");
}

export function getMaxDebateBid(player) {
  return Math.max(0, Math.floor(Math.min(DEBATE_MAX_BID, player.cash) / DEBATE_STEP) * DEBATE_STEP);
}

const BOT_BID_SHARE = { casual: 0.2, competitive: 0.35, cutthroat: 0.45 };

// Bots bid a slice of their cash, and push harder when a win would lift them a tier
export function aiDebateBid(state, player) {
  const nearTier = getApprovalTier(player.approval + DEBATE_WIN_APPROVAL).price < getApprovalTier(player.approval).price;
  const share = (BOT_BID_SHARE[state.options?.aiDifficulty] ?? 0.35) * (0.4 + random() * 1.2) * (nearTier ? 1.3 : 1) * trait(player, "debate") * goalTrait(player, "debate");
  return Math.min(Math.round((player.cash * share) / DEBATE_STEP) * DEBATE_STEP, getMaxDebateBid(player));
}

// Every bid is spent, win or lose. A tied top bid goes to whoever is behind on Electoral Votes.
export function holdDebate(state, bids) {
  const ranked = state.players
    .filter((player) => !player.out)
    .map((player) => {
      const bid = Math.max(0, Math.min(bids[player.id] || 0, getMaxDebateBid(player)));
      // A running mate can make a bid count for more or less, but only if there is one
      const score = bid ? Math.max(0, bid + mateEffect(player, "debate", 0)) : 0;
      return { player, bid, score, ev: calculatePlayerEV(state, player.id).ev };
    })
    .sort((a, b) => b.score - a.score || a.ev - b.ev || a.player.approval - b.player.approval);
  const { number, topic } = state.pendingDebate;
  state.pendingDebate = null;

  const entries = ranked.map(({ player, bid, score }) => ({ playerId: player.id, bid, score, approvalChange: 0 }));
  const top = ranked[0].score;
  const lowest = ranked.at(-1).score;
  if (top === 0) {
    ranked.forEach(({ player, bid }) => {
      player.cash -= bid;
      state.donorBallPot += bid;
    });
    addLog(state, "🎤 Nobody prepared enough for the debate, so nobody won it.");
    return { number, topic, entries, winnerId: null };
  }
  entries[0].approvalChange = DEBATE_WIN_APPROVAL;
  // Only a clear last place gets punished
  if (lowest < top && ranked.filter((r) => r.score === lowest).length === 1) entries.at(-1).approvalChange = DEBATE_LAST_APPROVAL;

  ranked.forEach(({ player, bid }, i) => {
    player.cash -= bid;
    state.donorBallPot += bid;
    player.approval += entries[i].approvalChange;
  });
  const winner = ranked[0].player;
  if (winner.stats) winner.stats.debatesWon = (winner.stats.debatesWon || 0) + 1;
  addLog(state, `🎤 ${winner.name} ${verb(winner, "wins", "win")} the debate with ${formatMoney(ranked[0].bid)} of prep (+${DEBATE_WIN_APPROVAL} Approval).`, "state_win");
  if (entries.at(-1).approvalChange) {
    const last = ranked.at(-1).player;
    addLog(state, `🎤 ${last.name} ${verb(last, "finishes", "finish")} last (${DEBATE_LAST_APPROVAL} Approval).`, "approval");
  }
  return { number, topic, entries, winnerId: winner.id };
}
