// Smart AI candidate decision-making (scales by difficulty: casual / competitive / cutthroat)

import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { NETWORKING_UPGRADE_COST } from "../data/careers.js";
import { getPlayerProperties, getStateControl } from "./state.js";
import { buildStructure, canBuildOnProperty, mortgageProperty, sellStructure, upgradeNetworking } from "./rules.js";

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

  const stateProps = getStateProperties(prop.state);
  const ownedInState = stateProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInState + 1 === stateProps.length) return true;

  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length && player.cash >= prop.cost + 40) return true;

  return player.cash - prop.cost >= prof.buffer || state.round <= 4;
}

export function aiAuctionBid(state, player, propertyId, currentBid) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop) return null;
  const prof = diffProfile(state);

  let maxBid = prop.cost * prof.auctionMult;
  const stateProps = getStateProperties(prop.state);
  const ownedInState = stateProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInState + 1 === stateProps.length) maxBid *= 1.35;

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
  if (player.laps >= 1 && player.networking < 3) {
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

export function aiEvaluateTrade(state, toPlayer, giveProps, receiveProps, cashDelta) {
  const prof = diffProfile(state);
  const valueOf = (pid, isReceiving) => {
    const prop = PROPERTY_MAP[pid];
    let v = prop.cost;
    const setProps = getSetProperties(prop.setId);
    const ownedCount = setProps.filter((p) => state.ownership[p.id].ownerId === toPlayer.id).length;
    if (isReceiving && ownedCount + 1 === setProps.length) v *= 1.45;
    if (!isReceiving && ownedCount === setProps.length) v *= 1.6;
    const stateOwner = getStateControl(state, prop.state);
    if (!isReceiving && stateOwner === toPlayer.id) v *= 1.8;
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
    const stateProps = getStateProperties(prop.state);
    const ownedInState = stateProps.filter((p) => state.ownership[p.id].ownerId === aiPlayer.id).length;
    const setProps = getSetProperties(prop.setId);
    const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === aiPlayer.id).length;
    return ownedInState + 1 === stateProps.length || ownedInSet + 1 === setProps.length;
  });

  if (!missingTargets.length) return null;
  const targetProp = missingTargets[Math.floor(Math.random() * missingTargets.length)];
  const targetOwnerId = state.ownership[targetProp.id].ownerId;
  const partner = partners.find((p) => p.id === targetOwnerId);

  // Offer a fair cash sweetener (+15% over face value) or a single spare property + cash
  const cashOffer = Math.min(Math.round(targetProp.cost * 1.15), Math.max(0, aiPlayer.cash - 100));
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
