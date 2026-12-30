import {random} from "../random.js";
// Bot personalities at work: what each one favors, and the grudges they hold

import { PERSONALITIES, PERSONALITY_MAP } from "../data/personalities.js";
import { PROPERTY_MAP } from "../data/properties.js";
import { REGION_OF } from "../data/regions.js";
import { STATES } from "../data/states.js";

export const GRUDGE_MAX = 5;
export const GRUDGE_FADE_ROUNDS = 5; // every grudge cools by 1 this often

export function getPersonality(player) {
  return PERSONALITY_MAP[player?.personalityId] || null;
}

// A trait multiplier, or 1 for humans and bots without a personality
export function trait(player, name) {
  return getPersonality(player)?.traits[name] ?? 1;
}

// How much more (or less) than usual this bot wants an endorsement
export function getAppetite(player, propertyId) {
  const code = PROPERTY_MAP[propertyId].state;
  if (player.personalityId === "hometown" && player.homeRegion) return REGION_OF[code] === player.homeRegion ? 1.25 : 0.95;
  if (player.personalityId === "bigshot") return STATES[code].propsRequired > 1 ? 1.25 : 0.95;
  return 1;
}

// Turn setup choices into personalities. "random" draws one nobody else has.
export function assignPersonalities(configs, shuffle) {
  const taken = new Set(configs.filter((c) => c.isAI).map((c) => c.personalityId));
  const pool = shuffle(PERSONALITIES.map((p) => p.id).filter((id) => !taken.has(id)));
  return configs.map((c) => {
    if (!c.isAI || !c.personalityId) return null;
    if (c.personalityId === "random") return pool.pop();
    return PERSONALITY_MAP[c.personalityId] ? c.personalityId : null;
  });
}

export function getGrudge(player, rivalId) {
  return player.grudges?.[rivalId] || 0;
}

export function addGrudge(player, rivalId, amount) {
  if (!getPersonality(player)) return;
  player.grudges = { ...player.grudges, [rivalId]: Math.min(GRUDGE_MAX, getGrudge(player, rivalId) + amount) };
}

export function fadeGrudges(state) {
  if (state.round % GRUDGE_FADE_ROUNDS !== 0) return;
  for (const p of state.players) {
    for (const id of Object.keys(p.grudges || {})) p.grudges[id] = Math.max(0, p.grudges[id] - 1);
  }
}

// The rival a bot is angriest at, or null
export function getTopGrudge(player) {
  const [top] = Object.entries(player.grudges || {}).sort((a, b) => b[1] - a[1]);
  return top?.[1] > 0 ? { rivalId: top[0], level: top[1] } : null;
}

export function getLine(player, event, vars = {}) {
  const line = getPersonality(player)?.lines[event];
  if (!line) return null;
  let text = Array.isArray(line) ? line[Math.floor(random() * line.length)] : line;
  // A player still named "You" isn't addressed by name
  if (vars.rival === "You") {
    text = text.replace(/, \{rival\}/, "").replace(/\{rival\}, (\w)/, (_, c) => c.toUpperCase());
  }
  return text.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");
}
