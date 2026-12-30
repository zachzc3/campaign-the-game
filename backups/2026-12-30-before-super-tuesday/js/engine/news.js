// The news cycle: a story is forecast one round ahead, runs for a few rounds, then fades

import { NEWS_MAP, NEWS_STORIES } from "../data/news.js";
import { PROPERTIES } from "../data/properties.js";
import { REGIONS } from "../data/regions.js";
import { addLog, getRoundsLeft, shuffle } from "./state.js";

export const NEWS_FIRST_ROUND = 8;
export const NEWS_EVERY = 10;
export const NEWS_LENGTH = 5;
const MIN_OPENINGS = 2; // a price story needs something left to buy
const MIN_ROUNDS_LEFT = 3; // too late for news after this

const isStoryRound = (round) => round >= NEWS_FIRST_ROUND && (round - NEWS_FIRST_ROUND) % NEWS_EVERY === 0;

export function getHeadline(item) {
  return NEWS_MAP[item.id].headline.replace("{area}", item.regionId ? REGIONS[item.regionId].name : "");
}

function canRun(state, story) {
  if (!story.needs) return true;
  if (story.needs === "openings") {
    return PROPERTIES.filter((p) => story.states.includes(p.state) && !state.ownership[p.id].ownerId).length >= MIN_OPENINGS;
  }
  return Boolean(state.options[story.needs]);
}

function drawStory(state) {
  const { seen } = state.news;
  const [story] = shuffle(NEWS_STORIES.filter((s) => !seen.includes(s.id) && canRun(state, s)));
  if (!story) return null;
  seen.push(story.id);
  const regionId = story.states === "region" ? shuffle(Object.keys(REGIONS))[0] : null;
  return { id: story.id, regionId, states: regionId ? REGIONS[regionId].states : story.states };
}

// Runs once at the start of each round
export function updateNews(state) {
  if (!state.options?.mapNews) return;
  const news = (state.news ??= { active: null, next: null, seen: [], flash: false });
  if (news.active && state.round > news.active.until) {
    addLog(state, `🗞️ Old news: ${getHeadline(news.active)}. Things are back to normal.`);
    news.active = null;
  }
  if (news.next && isStoryRound(state.round)) {
    news.active = { ...news.next, until: state.round + NEWS_LENGTH - 1 };
    news.next = null;
    news.flash = true; // waiting to be shown on screen
    addLog(state, `🗞️ ${getHeadline(news.active)}! ${NEWS_MAP[news.active.id].rule} (through round ${news.active.until})`, "state_win");
  }
  if (isStoryRound(state.round + 1) && getRoundsLeft(state) > MIN_ROUNDS_LEFT) {
    news.next = drawStory(state);
    if (news.next) addLog(state, `📡 Coming next round: ${getHeadline(news.next)}. ${NEWS_MAP[news.next.id].rule}`, "special");
  }
}
