// Auction bidding for AI candidates

import { PROPERTY_MAP } from "../data/properties.js";
import { aiAuctionBid } from "./ai.js";
import { isOpenTo, shuffle } from "./state.js";

export const BID_STEP = 10;

export function getOpeningPrice(propertyId) {
  return Math.max(10, Math.round(PROPERTY_MAP[propertyId].cost * 0.4));
}

// At least one rival must be eligible to bid (and able to cover the first bid) for an auction to make sense
export function hasEligibleRivals(state, propertyId, passerId) {
  const minBid = getOpeningPrice(propertyId) + BID_STEP;
  return state.players.some(
    (p) => p.id !== passerId && isOpenTo(state, p, propertyId) && p.cash >= minBid
  );
}

// One bot raises the price. Returns { price, leaderId }, or null if every bot is out.
export function raiseByBot(state, propertyId, price, leaderId, excludeId = null) {
  for (const bot of shuffle(state.players)) {
    if (!bot.isAI || bot.id === leaderId || bot.id === excludeId || !isOpenTo(state, bot, propertyId)) continue;
    const bid = aiAuctionBid(state, bot, propertyId, price);
    if (bid) return { price: bid, leaderId: bot.id };
  }
  return null;
}

// Bots bid against each other until only one is left
export function finishBotBidding(state, propertyId, price, leaderId, excludeId = null) {
  let current = { price, leaderId };
  for (let next = current; next; next = raiseByBot(state, propertyId, current.price, current.leaderId, excludeId)) current = next;
  return current;
}

// One human names a top price and the bidding plays out in BID_STEP raises, as if they answered every bid by hand.
// They pay only enough to beat the last bot; past their limit the bots settle it between themselves.
export function resolveMaxBid(state, propertyId, price, leaderId, humanId, max, excludeId = null) {
  let current = { price, leaderId };
  while (current.price + BID_STEP <= max) {
    current = { price: current.price + BID_STEP, leaderId: humanId };
    const raise = raiseByBot(state, propertyId, current.price, humanId, excludeId);
    if (!raise) return current;
    current = raise;
  }
  return finishBotBidding(state, propertyId, current.price, current.leaderId, excludeId);
}

// Slider range for a top bid: from the next raise up to three times the list price, or all the bidder's cash
export function getMaxBidRange(player, propertyId, price, listPrice) {
  const min = price + BID_STEP;
  const steps = Math.floor((Math.min(player.cash, Math.max(min, PROPERTY_MAP[propertyId].cost * 3)) - min) / BID_STEP);
  const max = min + Math.max(0, steps) * BID_STEP;
  const start = min + Math.round((listPrice - min) / BID_STEP) * BID_STEP;
  return { min, max, value: Math.min(max, Math.max(min, start)) };
}
