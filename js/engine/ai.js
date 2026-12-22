// Smart AI candidate decision-making (scales by difficulty: casual / competitive / cutthroat)

import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { NETWORKING_UPGRADE_COST } from "../data/careers.js";
import { calculatePlayerEV, getCurrentPlayer, getPlayerById, getPlayerProperties, getRoundsLeft, getStateControl, previewStateControl } from "./state.js";
import { buildStructure, canBuildOnProperty, executeTrade, mortgageProperty, sellStructure, upgradeNetworking } from "./rules.js";

function diffProfile(state) {
  const d = state.options?.aiDifficulty || "competitive";
  if (d === "casual") {
    return { buffer: 220, auctionMult: 0.9, tradeAccept: 1.08, tradeProposeChance: 0.12 };
  }
  if (d === "cutthroat") {
    return { buffer: 60, auctionMult: 1.3, tradeAccept: 0.92, tradeProposeChance: 0.35 };
  }
  return { buffer: 120, auctionMult: 1.12, tradeAccept: 0.97, tradeProposeChance: 0.22 };
}

export function aiShouldBuyProperty(state, player, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop || player.cash < prop.cost) return false;
  const prof = diffProfile(state);

  const winnerIfBought = previewStateControl(state, propertyId, player.id);
  if (winnerIfBought === player.id) return true;

  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length && player.cash >= prop.cost + 40) return true;

  // Don't hand a rival the state by claiming its last endorsement (casual bots miss this)
  if (winnerIfBought !== "mixed" && state.options?.aiDifficulty !== "casual") return false;

  // Leftover cash is worthless on Election Day, so spend freely near the end
  return player.cash - prop.cost >= prof.buffer || state.round <= 4 || getRoundsLeft(state) <= 10;
}

export function aiAuctionBid(state, player, propertyId, currentBid) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop) return null;
  const prof = diffProfile(state);

  let maxBid = prop.cost * prof.auctionMult;
  if (previewStateControl(state, propertyId, player.id) === player.id) maxBid *= 1.35;

  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length) maxBid *= 1.25;

  maxBid = Math.min(Math.floor(maxBid), player.cash - 40);
  const nextBid = currentBid + 10;
  if (nextBid <= maxBid) return nextBid;
  return null;
}

export function aiChooseGovernor(state, player) {
  const govs = PROPERTIES.filter((p) => p.role === "governor" && !state.ownership[p.id].ownerId && player.cash >= p.cost);
  if (govs.length === 0) return null;
  const preferred = ["sc_gov", "al_gov", "la_gov", "ky_gov", "ok_gov", "or_gov", "ca_gov"];
  for (const id of preferred) {
    if (govs.some((g) => g.id === id)) return id;
  }
  return govs[0].id;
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
  const prof = diffProfile(state);
  if (player.laps >= 1 && player.networking < 3 && getRoundsLeft(state) > 10) {
    const cost = NETWORKING_UPGRADE_COST[player.networking];
    if (player.cash >= cost + prof.buffer + 150) {
      upgradeNetworking(state, player.id);
    }
  }

  for (const prop of PROPERTIES) {
    const check = canBuildOnProperty(state, player.id, prop.id);
    if (check.ok && player.cash >= check.cost + prof.buffer + 80) {
      buildStructure(state, player.id, prop.id);
      if (player.cash < prof.buffer + 120) break;
    }
  }
}

export function aiChooseVP(state) {
  const priority = [
    "vp_tech_mogul",
    "vp_senator",
    "vp_public_organizer",
    "vp_governor",
    "vp_civil_rights",
    "vp_military_leader",
    "vp_populist",
    "vp_representative",
  ];
  for (const id of priority) {
    if (state.availableVPs.includes(id)) return id;
  }
  return state.availableVPs[0] || null;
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
  const prof = diffProfile(state);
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
    // States get much harder to pry loose as Election Day approaches
    if (!isReceiving && stateOwner === toPlayer.id) v *= getRoundsLeft(state) <= 10 ? 4 : 1.8;
    return v;
  };

  let incoming = cashDelta;
  for (const pid of giveProps) incoming += valueOf(pid, true);

  let outgoing = 0;
  for (const pid of receiveProps) outgoing += valueOf(pid, false);

  return incoming >= outgoing * prof.tradeAccept;
}

// Look for a smart proactive trade the AI can propose to another player (prefers human to make it exciting!)
export function aiFindProactiveTrade(state, aiPlayer) {
  if (state.aiTradeCooldown > 0 || aiPlayer.tradedThisTurn || aiPlayer.tradePermits <= 0) return null;
  if (state.round < 3) return null;
  const prof = diffProfile(state);
  if (Math.random() > prof.tradeProposeChance) return null;

  const partners = state.players.filter((p) => p.id !== aiPlayer.id && p.tradePermits > 0);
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
    return winsState || ownedInSet + 1 === setProps.length;
  });

  if (!missingTargets.length) return null;
  const targetProp = missingTargets[Math.floor(Math.random() * missingTargets.length)];
  const targetOwnerId = state.ownership[targetProp.id].ownerId;
  const partner = partners.find((p) => p.id === targetOwnerId);

  // Offer +15% over face value, or a big premium when the owner would be giving up the state
  const premium = getStateControl(state, targetProp.state) === partner.id ? 1.9 : 1.15;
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
