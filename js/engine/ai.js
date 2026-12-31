import {stopState} from '../data/table.js'
import {random} from "../random.js";
// Smart AI candidate decision-making (scales by difficulty: casual / competitive / cutthroat)

import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { NETWORKING_UPGRADE_COST } from "../data/careers.js";
import { REGION_BONUS, calculatePlayerEV, getCurrentPlayer, getPlayerById, getPlayerProperties, getFeeFor, getPurchasePrice, getApprovalTier, getRegionStandings, getRoundsLeft, getStateControl, isOpenTo, ownsFullSet, previewStateControl } from "./state.js";
import { BOARD_TILES } from "../data/board.js";
import { REGION_OF } from "../data/regions.js";
import { STATES } from "../data/states.js";
import { getRouteOptions, landingOnRoute } from "./routes.js";
import { canContest, getContestBlock, getContestCost, getContestOdds, getContestTargets, previewContest } from "./contest.js";
import { NEWS_MAP } from "../data/news.js";
import { mateEffect } from "./modifiers.js";
import { goalPull, goalTrait } from "./goals.js";
import { getAppetite, getGrudge, trait } from "./personality.js";
import { buildStructure, buyProperty, canBuildOnProperty, executeTrade, mortgageProperty, sellStructure, upgradeNetworking, useInspireCard } from "./rules.js";

// Personality and the current secret goal both decide which endorsements a bot loves
function appetite(state, player, propertyId) {
  return getAppetite(player, propertyId) * goalPull(state, player, propertyId);
}

// Difficulty sets the baseline and personality bends it
function botProfile(state, player) {
  const base = difficultyProfile(state);
  return {
    passOn: base.passOn || 0,
    buffer: base.buffer * trait(player, "buffer"),
    auctionMult: base.auctionMult * trait(player, "auction"),
    tradeAccept: base.tradeAccept * trait(player, "tradeAccept"),
    tradeProposeChance: base.tradeProposeChance * trait(player, "tradeChance") * goalTrait(player, "tradeChance"),
    contestChance: base.contestChance * trait(player, "contestChance") * goalTrait(player, "contestChance"),
    minOdds: base.minOdds * trait(player, "minOdds"),
  };
}

function difficultyProfile(state) {
  const d = state.options?.aiDifficulty || "competitive";
  if (d === "casual") {
    // Casual bots also let chances slip by: passOn is how often they skip an endorsement they could buy
    return { passOn: 0.3, startingBuys: 1, buffer: 220, auctionMult: 0.8, tradeAccept: 1.08, tradeProposeChance: 0.12, contestChance: 0.12, minOdds: 0.45 };
  }
  if (d === "cutthroat") {
    return { buffer: 60, auctionMult: 1.3, tradeAccept: 0.92, tradeProposeChance: 0.35, contestChance: 0.45, minOdds: 0.25 };
  }
  return { buffer: 120, auctionMult: 1.12, tradeAccept: 0.97, tradeProposeChance: 0.22, contestChance: 0.25, minOdds: 0.35 };
}

export function aiShouldBuyProperty(state, player, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop) return false;
  const price = getPurchasePrice(state, player, propertyId);
  if (player.cash < price) return false;
  const prof = botProfile(state, player);
  if (prof.passOn && random() < prof.passOn) return false;

  const winnerIfBought = previewStateControl(state, propertyId, player.id);
  if (winnerIfBought === player.id) return true;

  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length && player.cash >= price + 40) return true;

  // Don't hand a rival the state by claiming its last endorsement (casual bots miss this)
  if (winnerIfBought !== "mixed" && state.options?.aiDifficulty !== "casual") return false;

  // Leftover cash is worthless on Election Day, so spend freely near the end
  // Bots stretch further for the kind of endorsement they love
  return player.cash - price >= prof.buffer / appetite(state, player, propertyId) ** 2 || state.round <= 4 || getRoundsLeft(state) <= 10;
}

// Buy from the endorsements offered before the first turn. Casual bots stop after one.
export function aiBuyStartingOffers(state, player, offers) {
  const limit = difficultyProfile(state).startingBuys ?? offers.length;
  let bought = 0;
  for (const id of offers) {
    if (bought >= limit) break;
    if (aiShouldBuyProperty(state, player, id) && buyProperty(state, player.id, id).ok) bought++;
  }
  return bought;
}

export function aiAuctionBid(state, player, propertyId, currentBid) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop) return null;
  const prof = botProfile(state, player);

  const winnerIfBought = previewStateControl(state, propertyId, player.id);
  if (winnerIfBought && winnerIfBought !== "mixed" && winnerIfBought !== player.id && state.options?.aiDifficulty !== "casual") return null;

  let maxBid = prop.cost * prof.auctionMult * appetite(state, player, propertyId);
  if (winnerIfBought === player.id) maxBid *= 1.35;

  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length) maxBid *= 1.25 * trait(player, "sets");

  maxBid = Math.min(Math.floor(maxBid), player.cash - 40);
  const nextBid = currentBid + 10;
  if (nextBid <= maxBid) return nextBid;
  return null;
}

export function aiChooseGovernor(state, player) {
  const govs = PROPERTIES.filter((p) => p.role === "governor" && !state.ownership[p.id].ownerId && player.cash >= getPurchasePrice(state, player, p.id));
  if (govs.length === 0) return null;
  // The biggest state a single endorsement can win outright
  const value = (g) => (stopState(g).ev / STATES[g.state].propsRequired) * appetite(state, player, g.id);
  return govs.sort((a, b) => value(b) - value(a))[0].id;
}

export function aiChooseMilitaryBaseTargets(state, player, count) {
  const candidates = PROPERTIES.filter((p) => !state.ownership[p.id].militaryBase);
  candidates.sort((a, b) => b.cost - a.cost);
  return candidates.slice(0, count).map((p) => p.id);
}

export function aiShouldAcceptOctober(state, player, card) {
  if (card.acceptCost && player.cash < card.acceptCost + 80) return false;
  if (card.id === "oct_japan") return player.approval >= 0 || player.cash < 300;
  if (card.id === "oct_energy_lobby") return player.cash < 500;
  if (card.id === "oct_hacker") return player.cash < 150;
  return true;
}

export function aiShouldUseProtestForRent(player, rent) {
  return player.protestCards > 0 && rent >= 110;
}

export function aiShouldUseProtestForBadCard(player, kind, card) {
  if (player.protestCards <= 0) return false;
  if (kind === "leak" && card.id === "leak_china") return true;
  if (kind === "leak" && card.effect?.cashToPot >= 60) return true;
  return false;
}

export function aiTryEmergencyFunds(state, player, needed) {
  if (player.cash >= needed) return;
  const props = getPlayerProperties(state, player.id);

  // First mortgage unbuilt non-completed-state properties
  for (const prop of props) {
    if (player.cash >= needed) return;
    const slot = state.ownership[prop.id];
    if (!slot.mortgaged && slot.centers === 0 && !slot.hasHQ) {
      mortgageProperty(state, player.id, prop.id);
    }
  }
  // Then sell buildings if still short
  for (const prop of props) {
    while (player.cash < needed && (state.ownership[prop.id].hasHQ || state.ownership[prop.id].centers > 0)) {
      const res = sellStructure(state, player.id, prop.id);
      if (!res.ok) break;
    }
  }
}

export function aiDoPostMoveActions(state, player) {
  const prof = botProfile(state, player);
  if (aiShouldUseInspire(state, player)) useInspireCard(state, player.id);
  if (player.laps >= 1 && player.networking < 3 && getRoundsLeft(state) > 10) {
    const cost = NETWORKING_UPGRADE_COST[player.networking];
    if (player.cash >= cost + prof.buffer + 150) {
      upgradeNetworking(state, player.id);
    }
  }

  for (const prop of PROPERTIES) {
    const check = canBuildOnProperty(state, player.id, prop.id);
    if (check.ok && player.cash >= check.cost + (prof.buffer + 80) * trait(player, "build") * goalTrait(player, "build")) {
      buildStructure(state, player.id, prop.id);
      if (player.cash < (prof.buffer + 120) * trait(player, "build") * goalTrait(player, "build")) break;
    }
  }
}

// Play Inspire when the approval would lift a tier, when cash is short, or before it's too late to matter
function aiShouldUseInspire(state, player) {
  if (player.inspireCards <= 0) return false;
  const liftsTier = getApprovalTier(player.approval + 3).price < getApprovalTier(player.approval).price;
  return liftsTier || player.cash < 150 || getRoundsLeft(state) <= 15;
}

// Would endorsing here win its state and put this player ahead in the region?
function leadsRegionWith(state, player, propertyId) {
  if (!state.options?.regionBonus || previewStateControl(state, propertyId, player.id) !== player.id) return false;
  const code = PROPERTY_MAP[propertyId].state;
  const region = getRegionStandings(state).find((r) => r.id === REGION_OF[code]);
  if (region.leaderId === player.id) return false;
  const mine = region.totals[player.id] + STATES[code].ev;
  return Object.entries(region.totals).every(([id, ev]) => id === player.id || ev < mine);
}

// Rough value in $M of stopping on a space: open endorsements are good, rival turf is bad
function spaceValue(state, player, index) {
  const tile = BOARD_TILES[index];
  if (tile.type !== "property") return tile.corner === "donor" ? state.donorBallPot : 0;
  const slot = state.ownership[tile.propertyId];
  if (slot.ownerId === player.id) return ownsFullSet(state, player.id, PROPERTY_MAP[tile.propertyId].setId) ? 40 : 0;
  if (slot.ownerId) return -getFeeFor(state, player, tile.propertyId);
  if (!isOpenTo(state, player, tile.propertyId) || player.cash < getPurchasePrice(state, player, tile.propertyId)) return 0;
  const { ev, propsRequired } = stopState(PROPERTY_MAP[tile.propertyId]);
  return (ev / propsRequired) * 12 * appetite(state, player, tile.propertyId) + (leadsRegionWith(state, player, tile.propertyId) ? REGION_BONUS : 0);
}

// Pick a route by where this roll lands, what lies ahead, and how long it takes
export function aiChooseRoute(state, player, fork, steps) {
  const AVERAGE_ROLL = 7;
  const COST_PER_SPACE = 3; // a longer lap delays income
  const scored = getRouteOptions(player, fork).map((route) => {
    const spaces = Array.from({ length: route.length }, (_, i) => spaceValue(state, player, route.start + i));
    const average = spaces.reduce((a, b) => a + b, 0) / route.length;
    const laterStops = Math.max(0, route.length / AVERAGE_ROLL - 1);
    const landing = spaceValue(state, player, landingOnRoute(player, steps, fork, route.id));
    return { id: route.id, score: landing + average * laterStops - route.length * COST_PER_SPACE };
  });
  return scored.sort((a, b) => b.score - a.score)[0].id;
}

// Which running mate suits this bot: what the perk is worth to it, plus how much the mate's home state matters
export function aiChooseMate(state, player) {
  const ownsSets = getPlayerProperties(state, player.id).some((p) => ownsFullSet(state, player.id, p.setId));
  const fights = state.options.contests ? trait(player, "contestChance") * goalTrait(player, "contestChance") : 0;
  const debates = state.options.debates ? trait(player, "debate") * goalTrait(player, "debate") : 0;
  const nextTier = getApprovalTier(player.approval + 5).contest > getApprovalTier(player.approval).contest;
  const worth = {
    vp_senator: player.cash < 300 ? 130 : 90,
    vp_representative: 40 + 50 * fights,
    vp_tech_mogul: 110,
    vp_public_organizer: 95,
    vp_populist: 25 + 60 * debates,
    vp_military_leader: 95,
    vp_governor: (ownsSets ? 100 : 40) / trait(player, "build"),
    vp_civil_rights: nextTier ? 110 : 80,
  };
  const homeValue = ({ homeState }) => {
    const control = getStateControl(state, homeState);
    if (!control) return 0;
    return STATES[homeState].ev * (control === player.id ? 2 : 1 + 2 * Math.min(1.5, fights));
  };
  const score = (choice) => worth[choice.id] + homeValue(choice) + random() * 30;
  return state.convention.choices
    .filter((c) => !c.takenBy)
    .map((c) => ({ id: c.id, score: score(c) }))
    .sort((a, b) => b.score - a.score)[0].id;
}

// Would these properties changing hands give buyerId enough EV to win on the spot?
function tradeWinsElection(state, buyerId, sellerId, giveProps, receiveProps) {
  const swap = (pids, ownerId) => pids.forEach((pid) => { state.ownership[pid].ownerId = ownerId; });
  swap(giveProps, sellerId);
  swap(receiveProps, buyerId);
  const { ev } = calculatePlayerEV(state, buyerId);
  swap(giveProps, buyerId);
  swap(receiveProps, sellerId);
  return ev >= state.targetEV;
}

export function aiEvaluateTrade(state, toPlayer, giveProps, receiveProps, cashDelta) {
  const prof = botProfile(state, toPlayer);
  // Never sell a rival the presidency (casual bots miss this)
  const buyer = getCurrentPlayer(state);
  if (
    state.options?.aiDifficulty !== "casual" &&
    buyer.id !== toPlayer.id &&
    tradeWinsElection(state, buyer.id, toPlayer.id, giveProps, receiveProps)
  ) {
    return false;
  }
  const valueOf = (pid, isReceiving) => {
    const prop = PROPERTY_MAP[pid];
    let v = prop.cost;
    const setProps = getSetProperties(prop.setId);
    const ownedCount = setProps.filter((p) => state.ownership[p.id].ownerId === toPlayer.id).length;
    if (isReceiving && ownedCount + 1 === setProps.length) v *= 1.45;
    if (!isReceiving && ownedCount === setProps.length) v *= 1.6;
    const stateOwner = getStateControl(state, prop.state);
    // States get much harder to pry loose as Election Day approaches, and flush bots protect their won states & home turf
    if (!isReceiving && stateOwner === toPlayer.id) {
      v *= getRoundsLeft(state) <= 10 ? 4 : 1.8;
      if (toPlayer.cash >= 400) v *= 1.35;
    }
    if (!isReceiving && prop.state === toPlayer.homeState) {
      v *= 2.2;
    }
    // A lone office in a split state the seller is behind in pays no votes, so it is easier to part with
    if (!isReceiving && stateOwner === "mixed" && officesHeld(state, toPlayer.id, prop.state) < officesHeld(state, buyer.id, prop.state)) {
      v *= 0.85;
    }
    if (!isReceiving && state.options?.aiDifficulty !== "casual" && buyer.id !== toPlayer.id) {
      if (previewStateControl(state, pid, buyer.id) === buyer.id) v *= 1.25;
    }
    return v;
  };

  let incoming = cashDelta;
  for (const pid of giveProps) incoming += valueOf(pid, true);

  let outgoing = 0;
  for (const pid of receiveProps) outgoing += valueOf(pid, false);

  // A grudge makes every deal cost more
  // A repeat trading partner gets up to a 6% discount.
  const trust = Math.min(3, toPlayer.tradePartners?.[buyer.id] || 0);
  return incoming >= outgoing * (1 - 0.02 * trust) * prof.tradeAccept * (1 + 0.1 * getGrudge(toPlayer, buyer.id));
}

// Offices a player holds in one state (big states have a governor and two mayors)
function officesHeld(state, playerId, code) {
  return PROPERTIES.filter((p) => p.state === code && state.ownership[p.id].ownerId === playerId).length;
}

// Pick a rival endorsement worth a dice-off, or null. Values EV gained plus EV taken from the leader.
export function aiChooseContest(state, player) {
  if (getContestBlock(state, player)) return null;
  const prof = botProfile(state, player);
  const lastPush = getRoundsLeft(state) <= 5;
  const angriest = Math.max(0, ...state.players.map((p) => getGrudge(player, p.id)));
  // Cheap contests are worth looking at more often
  const onSale = mateEffect(player, "contestCost", 1) < 1 || (state.news?.active && NEWS_MAP[state.news.active.id].effect.contestCost < 1);
  if (!lastPush && (player.approval <= -9 || random() > prof.contestChance * (onSale ? 1.4 : 1) + angriest * 0.05)) return null;
  // Hold off where a headline is about to make contests cheaper or easier (casual bots don't plan ahead)
  const next = state.options?.aiDifficulty !== "casual" ? state.news?.next : null;
  const worthWaiting = next && (NEWS_MAP[next.id].effect.contestCost < 1 || NEWS_MAP[next.id].effect.attack > 0) ? next.states : [];

  const evs = state.players.filter((p) => p.id !== player.id).map((p) => ({ id: p.id, ev: calculatePlayerEV(state, p.id).ev }));
  const topRival = evs.sort((a, b) => b.ev - a.ev)[0];
  const reserve = lastPush ? 0 : (prof.buffer + 150) * trait(player, "contestReserve"); // keep enough to buy open endorsements
  let best = null;
  for (const prop of getContestTargets(state, player)) {
    if (worthWaiting.includes(prop.state)) continue;
    const cost = getContestCost(state, player, prop.id);
    if (!canContest(state, player, prop.id).ok || player.cash - cost < reserve) continue;
    const odds = getContestOdds(state, player, prop.id);
    if (odds < prof.minOdds) continue;
    const change = previewContest(state, player, prop.id);
    const value = change[player.id] - Math.min(0, change[topRival.id]) * 0.6;
    const grudge = getGrudge(player, state.ownership[prop.id].ownerId);
    const score = odds * value * appetite(state, player, prop.id) * (1 + 0.3 * grudge) * Math.sqrt((prop.cost * 2) / cost);
    if (value > 0 && (!best || score > best.score)) best = { id: prop.id, score };
  }
  return best?.id || null;
}

// Look for a smart proactive trade the AI can propose to another player (prefers human to make it exciting!)
export function aiFindProactiveTrade(state, aiPlayer) {
  if (state.aiTradeCooldown > 0 || aiPlayer.tradedThisTurn || aiPlayer.tradePermits <= 0) return null;
  if (state.round < 3) return null;
  const prof = botProfile(state, aiPlayer);
  if (random() > prof.tradeProposeChance) return null;

  const partners = state.players.filter((p) => p.id !== aiPlayer.id && p.tradePermits > 0 && getGrudge(aiPlayer, p.id) < 3);
  if (!partners.length) return null;

  // Find a property that completes a state or set for aiPlayer
  const missingTargets = PROPERTIES.filter((prop) => {
    const ownerId = state.ownership[prop.id].ownerId;
    if (!ownerId || ownerId === aiPlayer.id) return false;
    const partner = partners.find((p) => p.id === ownerId);
    if (!partner) return false;
    const winsState =
      getStateControl(state, prop.state) !== aiPlayer.id &&
      previewStateControl(state, prop.id, aiPlayer.id) === aiPlayer.id;
    const setProps = getSetProperties(prop.setId);
    const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === aiPlayer.id).length;
    // Big states need every office: buy out a rival's lone office where this bot holds more
    const consolidates = getStateControl(state, prop.state) === "mixed" &&
      officesHeld(state, aiPlayer.id, prop.state) > officesHeld(state, ownerId, prop.state);
    return winsState || consolidates || ownedInSet + 1 === setProps.length;
  });

  if (!missingTargets.length) return null;
  // Finishing a state comes first, then buying out a rival's lone office in a split state
  const rank = (prop) => previewStateControl(state, prop.id, aiPlayer.id) === aiPlayer.id ? (getStateControl(state, prop.state) === "mixed" ? 0 : 2)
    : getStateControl(state, prop.state) === "mixed" ? 1 : 2;
  const best = Math.min(...missingTargets.map(rank));
  const pool = missingTargets.filter((prop) => rank(prop) === best);
  const targetProp = pool[Math.floor(random() * pool.length)];
  const targetOwnerId = state.ownership[targetProp.id].ownerId;
  const partner = partners.find((p) => p.id === targetOwnerId);

  // Offer +15% over face value, more when the office completes a state, and a big premium when the owner would be giving up the state
  const control = getStateControl(state, targetProp.state);
  const completes = control !== aiPlayer.id && previewStateControl(state, targetProp.id, aiPlayer.id) === aiPlayer.id;
  const premium = control === partner.id ? 1.9 : completes ? 1.6 : control === "mixed" ? 1.3 : 1.15;
  const cashOffer = Math.min(Math.round(targetProp.cost * premium), Math.max(0, aiPlayer.cash - 100));
  if (cashOffer >= targetProp.cost * 0.85 && cashOffer <= 1000) {
    return {
      fromId: aiPlayer.id,
      toId: partner.id,
      giveProps: [],
      receiveProps: [targetProp.id],
      cashDelta: cashOffer,
    };
  }
  return null;
}

// Settle an offer between two AI candidates without a prompt. Returns true if the deal closed.
export function aiResolveBotTrade(state, offer) {
  const target = getPlayerById(state, offer.toId);
  if (!aiEvaluateTrade(state, target, offer.giveProps, offer.receiveProps, offer.cashDelta)) return false;
  const res = executeTrade(state, offer.fromId, offer.toId, offer.giveProps, offer.receiveProps, offer.cashDelta);
  if (res.ok) state.aiTradeCooldown = 3;
  return res.ok;
}
