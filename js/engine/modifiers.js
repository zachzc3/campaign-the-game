// Temporary and lasting changes to the rules: what the news is doing to a state, and what a running mate brings.
// Kept free of other engine imports so state.js can use it.

import { NEWS_MAP } from "../data/news.js";
import { MATE_MAP } from "../data/careers.js";

// The news story in effect in a state right now, or null
export function getStoryIn(state, stateCode) {
  const active = state.phase === "ended" ? null : state.news?.active;
  return active?.states.includes(stateCode) ? NEWS_MAP[active.id] : null;
}

export function newsEffect(state, stateCode, key, fallback) {
  return getStoryIn(state, stateCode)?.effect[key] ?? fallback;
}

// Only mates picked at a convention have a ticket. Older saves can hold a mate without one.
export function mateEffect(player, key, fallback) {
  return (player?.ticket && MATE_MAP[player.ticket.id]?.lasting[key]) ?? fallback;
}

export function isMateHome(player, stateCode) {
  return Boolean(player?.ticket) && player.ticket.homeState === stateCode;
}
