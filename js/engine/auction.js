// Auction bidding for AI candidates

import { PROPERTY_MAP } from "../data/properties.js";
import { aiAuctionBid } from "./ai.js";
import { isOpenTo, shuffle } from "./state.js";

export const BID_STEP = 10;

export function getOpeningPrice(propertyId) {
  return Math.max(10, Math.round(PROPERTY_MAP[propertyId].cost * 0.4));
}

// One bot raises the price. Returns { price, leaderId }, or null if every bot is out.
export function raiseByBot(state, propertyId, price, leaderId) {
  for (const bot of shuffle(state.players)) {
    if (!bot.isAI || bot.id === leaderId || !isOpenTo(state, bot, propertyId)) continue;
    const bid = aiAuctionBid(state, bot, propertyId, price);
    if (bid) return { price: bid, leaderId: bot.id };
  }
  return null;
}

// Bots bid against each other until only one is left
export function finishBotBidding(state, propertyId, price, leaderId) {
  let current = { price, leaderId };
  for (let next = current; next; next = raiseByBot(state, propertyId, current.price, current.leaderId)) current = next;
  return current;
}
