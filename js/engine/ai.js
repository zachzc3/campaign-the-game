// Smart AI candidate decision-making

import { BOARD_TILES } from "../data/board.js";
import { PROPERTIES, PROPERTY_MAP, getSetProperties, getStateProperties } from "../data/properties.js";
import { NETWORKING_UPGRADE_COST, VICE_PRESIDENTS } from "../data/careers.js";
import { calculatePlayerEV, getBuildCost, getStateControl, ownsFullSet } from "./state.js";
import { buildStructure, canBuildOnProperty, upgradeNetworking } from "./rules.js";

export function aiShouldBuyProperty(state, player, propertyId) {
  const prop = PROPERTY_MAP[propertyId];
  if (!prop || player.cash < prop.cost) return false;

  // Always buy if it completes a state!
  const stateProps = getStateProperties(prop.state);
  const ownedInState = stateProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInState + 1 === stateProps.length) return true;

  // Always buy if it completes a color set!
  const setProps = getSetProperties(prop.setId);
  const ownedInSet = setProps.filter((p) => state.ownership[p.id].ownerId === player.id).length;
  if (ownedInSet + 1 === setProps.length && player.cash >= prop.cost + 40) return true;

  // Otherwise buy if we keep at least a $120M buffer (or early game)
  return player.cash - prop.cost >= 120 || state.round <= 4;
}

export function aiChooseGovernor(state, player) {
  const govs = PROPERTIES.filter((p) => p.role === "governor" && !state.ownership[p.id].ownerId && player.cash >= p.cost);
  if (govs.length === 0) return null;
  // Prefer high-EV single-property states (SC 9, AL 9, LA 8, KY 8, OR 7, OK 7) or CA/FL/TX
  const preferred = ["sc_gov", "al_gov", "la_gov", "ky_gov", "ok_gov", "or_gov", "ca_gov"];
  for (const id of preferred) {
    if (govs.some((g) => g.id === id)) return id;
  }
  return govs[0].id;
}

export function aiChooseMilitaryBaseTargets(state, player, count) {
  const candidates = PROPERTIES.filter((p) => !state.ownership[p.id].militaryBase);
  // Prioritize CA, TX, NY, FL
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
  return player.protestCards > 0 && rent >= 120;
}

export function aiShouldUseProtestForBadCard(player, kind, card) {
  if (player.protestCards <= 0) return false;
  if (kind === "leak" && card.id === "leak_china") return true;
  if (kind === "leak" && card.effect?.cashToPot >= 60) return true;
  return false;
}

export function aiDoPostMoveActions(state, player) {
  // 1. Upgrade networking if flush
  if (player.laps >= 1 && player.networking < 3) {
    const cost = NETWORKING_UPGRADE_COST[player.networking];
    if (player.cash >= cost + 300) {
      upgradeNetworking(state, player.id);
    }
  }

  // 2. Build Campaign Centers / HQ if standing on a complete set or corner
  for (const prop of PROPERTIES) {
    const check = canBuildOnProperty(state, player.id, prop.id);
    if (check.ok && player.cash >= check.cost + 200) {
      buildStructure(state, player.id, prop.id);
      if (player.cash < 250) break;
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
  // From `toPlayer` perspective: they RECEIVE giveProps + cashDelta, and GIVE receiveProps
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

  return incoming >= outgoing * 0.95;
}
