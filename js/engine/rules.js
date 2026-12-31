import {stopState} from '../data/table.js'
import {tableLanding} from './table.js'
import {votes} from '../data/table.js'
import {payroll} from './advanced.js'
import {superTuesday} from './dropout.js'
import {random} from "../random.js";
// Core game rules and mutations (pure state transitions)

import { BOARD_TILES, CORNER_INDICES } from "../data/board.js";
import { PROPERTY_MAP, getSetProperties } from "../data/properties.js";
import { REGIONS } from "../data/regions.js";
import { STATES } from "../data/states.js";
import { fadeGrudges } from "./personality.js";
import { NETWORKING_UPGRADE_COST } from "../data/careers.js";
import { scheduleConvention } from "./convention.js";
import { isDebateRound, scheduleDebate } from "./debate.js";
import { checkGoals, dealOpeningGoals } from "./goals.js";
import { isMateHome, mateEffect } from "./modifiers.js";
import { updateNews } from "./news.js";
import { nextTile, passesHome } from "./routes.js";
import {
  addLog,
  calculatePlayerEV,
  checkVictory,
  drawCardId,
  formatMoney,
  getBuildCost,
  getCardById,
  getCurrentPlayer,
  getFeeFor,
  getLapIncome,
  getMortgageValue,
  getNetworkingIncome,
  getNewsIncome,
  getRegionIncome,
  getPlayerById,
  getPurchasePrice,
  getRoundsLeft,
  getStateControl,
  getStateControlDetail,
  getUnmortgageCost,
  holdElection,
  isOpenTo,
  ownsFullSet,
  recordEvSnapshot,
  verb,
} from "./state.js";

export function rollDice() {
  const d1 = 1 + Math.floor(random() * 6);
  const d2 = 1 + Math.floor(random() * 6);
  return [d1, d2];
}

// A movement roll. Tabletop adds a third, blue travel die for the 80-space board.
// Only the two white dice count for doubles, so extra turns stay as rare as before.
export function rollMove(state) {
  const dice = rollDice();
  if (state.options?.tabletop && state.options.travelDie !== false) dice.push(1 + Math.floor(random() * 6));
  return { dice, sum: dice.reduce((a, b) => a + b, 0), isDoubles: dice[0] === dice[1] };
}

export function payToPot(state, player, amount, reason = "") {
  const actual = Math.max(0, Math.min(amount, player.cash));
  player.cash -= actual;
  state.donorBallPot += actual;
  addLog(
    state,
    `${player.name} ${verb(player, "pays", "pay")} ${formatMoney(actual)} to the Donor Ball pot${reason ? ` (${reason})` : ""}.`,
    "money"
  );
  return actual;
}

export function sendToJail(state, player, reason = "Indicted!") {
  player.position = CORNER_INDICES.jail;
  player.inJail = true;
  player.jailTurns = 0;
  player.doublesStreak = 0;
  addLog(state, `⚖️ ${player.name} ${verb(player, "is", "are")} sent to Federal Detention (${reason}).`, "jail");
}

// The first lap ends when a candidate gets back around to their home state
function finishFirstLap(state, player) {
  player.firstLap = false;
  addLog(state, `🏠 ${player.name} ${verb(player, "is", "are")} back home in ${STATES[player.homeState].name}. The whole country is open!`, "state_win");
}

function awardLap(state, player) {
  player.laps += 1;
  const income = getLapIncome(state, player);
  const extras = [
    [getRegionIncome(state, player.id), "from regions"],
    [getNewsIncome(state, player.id), "from the news"],
    [mateEffect(player, "lap", 0), "from running mate"],
  ].filter(([amount]) => amount);
  player.cash += income;
  addLog(
    state,
    `💵 ${player.name} ${verb(player, "completes", "complete")} FEC Payday #${player.laps} and ${verb(player, "collects", "collect")} ${formatMoney(income)} (Networking Lv.${player.networking}${extras.map(([amount, source]) => `, ${formatMoney(amount)} ${source}`).join("")}).`,
    "money"
  );
}

export function chooseRoute(state, player, fork, routeId) {
  player.routes[fork.id] = routeId;
  const route = fork.routes.find((r) => r.id === routeId);
  addLog(state, `🧭 ${player.name} ${verb(player, "takes", "take")} the ${route.name} route.`);
}

// Move one space forward, following the player's chosen route at forks
export function stepPlayer(state, player) {
  if(player.turnAt?.corner===player.position){
    player.direction=player.turnAt.dir;
    player.position=(player.position+player.turnAt.offset+BOARD_TILES.length)%BOARD_TILES.length;
    delete player.turnAt;
  }
  player.position = nextTile(player, player.position);
  if (player.firstLap && player.position === player.homeIndex) finishFirstLap(state, player);
  if(player.direction){
    player.trailSteps=(player.trailSteps||0)+1
    if(player.position===CORNER_INDICES.fec&&(!player.laps||player.trailSteps>=BOARD_TILES.length/2)){
      player.trailSteps=0;awardLap(state,player)
    }
  }else if (player.position === CORNER_INDICES.fec) awardLap(state, player);
}

export function movePlayerBy(state, player, steps) {
  for (let i = 0; i < steps; i++) stepPlayer(state, player);
}

// Card jumps travel forward, so they can finish a first lap too
function jumpTo(state, player, target) {
  if (player.firstLap && passesHome(player, target)) finishFirstLap(state, player);
  player.position = target;
}

export function buyProperty(state, playerId, propertyId, customPrice = null) {
  const player = getPlayerById(state, playerId);
  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  if (!player || !prop || !slot || slot.ownerId) {
    return { ok: false, error: "Property unavailable." };
  }
  if (!isOpenTo(state, player, propertyId)) {
    return { ok: false, error: "Not open until you finish your first lap." };
  }
  const price = customPrice !== null ? customPrice : getPurchasePrice(state, player, propertyId);
  if (player.cash < price) {
    return { ok: false, error: "Insufficient funds." };
  }
  const prevEV = calculatePlayerEV(state, playerId).ev;
  const prevControl = getStateControl(state, prop.state);
  player.cash -= price;
  slot.ownerId = playerId;
  slot.mortgaged = false;
  slot.acquiredPrice = price;

  const after = calculatePlayerEV(state, playerId);
  const gainedEV = after.ev - prevEV;
  const detail = getStateControlDetail(state, prop.state);
  addLog(state, `🏛️ ${player.name} ${verb(player, "secures", "secure")} ${prop.name} for ${formatMoney(price)}.`, "property");
  if (gainedEV > 0) {
    const st = stopState(prop);
    if (player.stats) player.stats.statesCaptured += 1;
    state.lastCapturedState = {
      code: prop.state,
      name: st.name,
      ev: gainedEV,
      playerName: player.name,
      color: player.color,
      timestamp: Date.now(),
    };
    addLog(
      state,
      `⭐ ${player.name} ${verb(player, "WINS", "WIN")} ${st.name} (+${gainedEV} EV)${detail.byTiebreaker ? " via Governor tiebreaker" : ""}! Total: ${after.ev} / ${state.targetEV} EV.`,
      "state_win"
    );
  }
  // In swing-state games, claiming the last endorsement can hand the state to a rival
  let rivalWinnerId = null;
  const control = detail.ownerId;
  if (control !== prevControl && control !== "mixed" && control !== playerId) {
    rivalWinnerId = control;
    announceStateWin(state, control, prop.state, detail.byTiebreaker);
  }
  if (ownsFullSet(state, playerId, prop.setId)) {
    addLog(state, `🎨 ${player.name} now ${verb(player, "controls", "control")} the entire ${prop.setId.toUpperCase()} property set!`, "set_win");
  }
  recordEvSnapshot(state);
  checkVictory(state);
  return { ok: true, gainedEV, newEV: after.ev, rivalWinnerId, byTiebreaker: detail.byTiebreaker };
}

export function announceStateWin(state, playerId, stateCode, byTiebreaker = false) {
  const winner = getPlayerById(state, playerId);
  const st = STATES[stateCode];
  if (winner.stats) winner.stats.statesCaptured += 1;
  addLog(
    state,
    `⭐ ${winner.name} ${verb(winner, "WINS", "WIN")} ${st.name} (+${votes(state,stateCode)} EV)${byTiebreaker ? " via Governor tiebreaker" : ""}! Total: ${calculatePlayerEV(state, playerId).ev} / ${state.targetEV} EV.`,
    "state_win"
  );
}

export function awardAuction(state, winnerId, propertyId, bidAmount) {
  const res = buyProperty(state, winnerId, propertyId, bidAmount);
  if (res.ok) {
    const player = getPlayerById(state, winnerId);
    if (player?.stats) player.stats.auctionsWon += 1;
    addLog(state, `🔨 AUCTION: ${player.name} ${verb(player, "wins", "win")} ${PROPERTY_MAP[propertyId].name} for ${formatMoney(bidAmount)}!`, "property");
  }
  return res;
}

export function mortgageProperty(state, playerId, propertyId) {
  const player = getPlayerById(state, playerId);
  const slot = state.ownership[propertyId];
  const prop = PROPERTY_MAP[propertyId];
  if (!player || !slot || !prop || slot.ownerId !== playerId) {
    return { ok: false, reason: "You don't own this property." };
  }
  if (slot.mortgaged) return { ok: false, reason: "Already mortgaged." };
  if (slot.centers > 0 || slot.hasHQ) {
    return { ok: false, reason: "Sell Campaign Centers/HQ before mortgaging." };
  }
  const value = getMortgageValue(propertyId);
  slot.mortgaged = true;
  player.cash += value;
  addLog(state, `🏦 ${player.name} ${verb(player, "mortgages", "mortgage")} ${prop.name} for ${formatMoney(value)}.`, "money");
  return { ok: true, value };
}

export function unmortgageProperty(state, playerId, propertyId) {
  const player = getPlayerById(state, playerId);
  const slot = state.ownership[propertyId];
  const prop = PROPERTY_MAP[propertyId];
  if (!player || !slot || !prop || slot.ownerId !== playerId) {
    return { ok: false, reason: "You don't own this property." };
  }
  if (!slot.mortgaged) return { ok: false, reason: "Not mortgaged." };
  const cost = getUnmortgageCost(propertyId);
  if (player.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}.` };
  slot.mortgaged = false;
  player.cash -= cost;
  addLog(state, `🏦 ${player.name} ${verb(player, "unmortgages", "unmortgage")} ${prop.name} for ${formatMoney(cost)}.`, "money");
  return { ok: true, cost };
}

export function sellStructure(state, playerId, propertyId) {
  const player = getPlayerById(state, playerId);
  const slot = state.ownership[propertyId];
  const prop = PROPERTY_MAP[propertyId];
  if (!player || !slot || !prop || slot.ownerId !== playerId) {
    return { ok: false, reason: "You don't own this property." };
  }
  if (slot.hasHQ) {
    const refund = Math.round(prop.hqCost * 0.5);
    slot.hasHQ = false;
    player.cash += refund;
    addLog(state, `🏗️ ${player.name} ${verb(player, "sells", "sell")} Campaign HQ on ${prop.name} for ${formatMoney(refund)}.`, "money");
    return { ok: true, refund };
  }
  if (slot.centers > 0) {
    const refund = Math.round(prop.centerCost * 0.5);
    slot.centers -= 1;
    player.cash += refund;
    addLog(state, `🏗️ ${player.name} ${verb(player, "sells", "sell")} a Campaign Center on ${prop.name} for ${formatMoney(refund)}.`, "money");
    return { ok: true, refund };
  }
  return { ok: false, reason: "No buildings to sell." };
}

export function canBuildOnProperty(state, playerId, propertyId) {
  if(state.options.format==="grassroots")return {ok:false,reason:"No buildings in Grassroots."};
  const player = getPlayerById(state, playerId);
  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  if (!player || !prop || !slot) return { ok: false, reason: "Invalid property." };
  if (slot.ownerId !== playerId) return { ok: false, reason: "You don't own this property." };
  if (slot.mortgaged) return { ok: false, reason: "Unmortgage before building." };
  if (!ownsFullSet(state, playerId, prop.setId)) return { ok: false, reason: "Must own entire property set." };
  if (slot.hasHQ) return { ok: false, reason: "Campaign HQ already built." };

  const currentTile = BOARD_TILES[player.position];
  const onCorner = currentTile.type === "corner";
  const onThisSet =
    currentTile.type === "property" && PROPERTY_MAP[currentTile.propertyId].setId === prop.setId;
  if (!onCorner && !onThisSet) {
    return { ok: false, reason: "Stand on this property set or any corner tile to build." };
  }

  const isHQ = slot.centers >= 4;
  const cost = getBuildCost(state, playerId, propertyId, isHQ);
  if (player.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}.` };

  return { ok: true, isHQ, cost };
}

export function buildStructure(state, playerId, propertyId) {
  const check = canBuildOnProperty(state, playerId, propertyId);
  if (!check.ok) return check;
  const player = getPlayerById(state, playerId);
  const prop = PROPERTY_MAP[propertyId];
  const slot = state.ownership[propertyId];
  player.cash -= check.cost;
  if (player.stats) player.stats.buildingsBuilt += 1;
  if (check.isHQ) {
    player.builtHQ = true;
    slot.hasHQ = true;
    addLog(state, `🏢 ${player.name} ${verb(player, "builds", "build")} a Campaign HQ on ${prop.name} for ${formatMoney(check.cost)}!`, "build");
  } else {
    slot.centers += 1;
    addLog(
      state,
      `🏗️ ${player.name} ${verb(player, "builds", "build")} Campaign Center #${slot.centers} on ${prop.name} for ${formatMoney(check.cost)}.`,
      "build"
    );
  }
  return { ok: true, isHQ: check.isHQ, cost: check.cost };
}

export function upgradeNetworking(state, playerId) {
  if (state.options.format === "grassroots") return {ok:false,reason:"No paid upgrades in Grassroots."};
  const player = getPlayerById(state, playerId);
  if (!player) return { ok: false, reason: "Invalid player." };
  if (player.laps < 1) {
    return { ok: false, reason: "Complete your first FEC Quarter payday before upgrading Networking." };
  }
  if (player.networking >= 3) {
    return { ok: false, reason: "Already at max Networking Level (3)." };
  }
  const cost = NETWORKING_UPGRADE_COST[player.networking];
  if (player.cash < cost) {
    return { ok: false, reason: `Need ${formatMoney(cost)}.` };
  }
  player.cash -= cost;
  player.networking += 1;
  addLog(
    state,
    `📈 ${player.name} ${verb(player, "upgrades", "upgrade")} Networking to Level ${player.networking} (${formatMoney(getNetworkingIncome(player, state))}/lap) for ${formatMoney(cost)}!`,
    "upgrade"
  );
  return { ok: true };
}

export function placeMilitaryBase(state, playerId, propertyId) {
  const player = getPlayerById(state, playerId);
  const slot = state.ownership[propertyId];
  if (!player || !slot || player.unplacedMilitaryBases <= 0) return { ok: false };
  if (slot.militaryBase) return { ok: false, reason: "Already has a military base." };
  slot.militaryBase = true;
  player.unplacedMilitaryBases -= 1;
  addLog(state, `🎖️ ${player.name} ${verb(player, "stations", "station")} a Military Base at ${PROPERTY_MAP[propertyId].name} (+10% rent).`, "special");
  return { ok: true };
}

// Cap Military Base decommission refund at $100M and 50% of acquisition/list price to prevent buy-and-sell arbitrage
export function getMilitaryBaseSellValue(propertyId, slot) {
  const basis = slot?.acquiredPrice ?? PROPERTY_MAP[propertyId]?.cost ?? 0;
  return Math.max(10, Math.min(100, Math.round(basis * 0.5)));
}

export function sellMilitaryBase(state, playerId, propertyId) {
  const player = getPlayerById(state, playerId);
  const slot = state.ownership[propertyId];
  if (!player || !slot || slot.ownerId !== playerId || !slot.militaryBase) return { ok: false };
  const refund = getMilitaryBaseSellValue(propertyId, slot);
  slot.militaryBase = false;
  player.cash += refund;
  addLog(state, `🎖️ ${player.name} ${verb(player, "decommissions", "decommission")} the Military Base on ${PROPERTY_MAP[propertyId].name} for ${formatMoney(refund)}.`, "money");
  return { ok: true, refund };
}

export function useInspireCard(state, playerId) {
  const player = getPlayerById(state, playerId);
  if (!player || player.inspireCards <= 0) return { ok: false };
  player.inspireCards -= 1;
  player.approval += 3;
  player.cash += 50;
  addLog(state, `✊ ${player.name} ${verb(player, "plays", "play")} INSPIRE! +3 Public Approval and +$50M grassroots surge!`, "special");
  return { ok: true };
}

export function applyInstantCardEffect(state, player, effect) {
  if (!effect) return;
  if (effect.cash) {
    player.cash += effect.cash;
    addLog(state, `${player.name} ${verb(player, "receives", "receive")} ${formatMoney(effect.cash)}.`, "money");
  }
  if (effect.cashToPot) {
    payToPot(state, player, effect.cashToPot);
  }
  if (effect.approval) {
    player.approval += effect.approval;
    const sign = effect.approval > 0 ? "+" : "";
    addLog(state, `${player.name}: Public Approval ${sign}${effect.approval} (now ${player.approval}).`, "approval");
  }
  if (effect.tradePermits) {
    player.tradePermits += effect.tradePermits;
    addLog(state, `${player.name} ${verb(player, "gains", "gain")} +${effect.tradePermits} Trade Permit(s).`, "special");
  }
  if (effect.protestCards) {
    player.protestCards += effect.protestCards;
    addLog(state, `${player.name} ${verb(player, "gains", "gain")} ${effect.protestCards} Protest card(s).`, "special");
  }
  if (effect.militaryBases) {
    player.unplacedMilitaryBases += effect.militaryBases;
    addLog(state, `${player.name} ${verb(player, "gains", "gain")} ${effect.militaryBases} Military Base(s) to place!`, "special");
  }
  if (effect.skipTurns) {
    player.skipTurns += effect.skipTurns;
    addLog(state, `${player.name} will lose ${effect.skipTurns} turn(s).`, "jail");
  }
  if (effect.goToJail) {
    sendToJail(state, player, "Card Event");
  }
  if (effect.upgradeNetworkingFree) {
    if (player.networking < 3) {
      player.networking += 1;
      addLog(state, `${player.name} ${verb(player, "upgrades", "upgrade")} Networking to Level ${player.networking} for free!`, "upgrade");
    } else {
      player.cash += 150;
      addLog(state, `${player.name} ${verb(player, "is", "are")} already max Networking — ${verb(player, "receives", "receive")} $150M instead!`, "money");
    }
  }
  if (effect.stealFromOthers) {
    const amt = effect.stealFromOthers;
    for (const opp of state.players) {
      if (opp.id === player.id) continue;
      const paid = Math.min(amt, opp.cash);
      opp.cash -= paid;
      const toPlayer = Math.ceil(paid / 2);
      const toPot = paid - toPlayer;
      player.cash += toPlayer;
      state.donorBallPot += toPot;
    }
    addLog(state, `${player.name} ${verb(player, "triggers", "trigger")} an Opposition Audit on all rivals!`, "special");
  }
  if (effect.moveToCorner === "donor") {
    jumpTo(state, player, CORNER_INDICES.donor);
    const pot = state.options.format==="grassroots"?25:state.donorBallPot;
    player.cash += pot;
    state.donorBallPot = 200;
    addLog(state, `🎉 ${player.name} ${verb(player, "flies", "fly")} to the Donor Ball and ${verb(player, "collects", "collect")} ${formatMoney(pot)}! Pot replenished to $200M.`, "money");
  }
  if (effect.moveToCorner === "fec") {
    jumpTo(state, player, CORNER_INDICES.fec);
    awardLap(state, player);
  }
  if (effect.drawSpecial) {
    for (let i = 0; i < effect.drawSpecial; i++) {
      const cid = drawCardId(state, "special");
      const card = getCardById("special", cid);
      if (!card) continue;
      if (card.kind === "protest") player.protestCards += 1;
      else if (card.kind === "pardon") player.pardonCards += 1;
      else applyInstantCardEffect(state, player, card.effect);
      addLog(state, `✨ ${player.name} ${verb(player, "draws", "draw")} Special Ability: ${card.name} — ${card.text}`, "special");
    }
  }
}

export function executeTrade(state, fromId, toId, giveProps, receiveProps, cashDelta) {
  const from = getPlayerById(state, fromId);
  const to = getPlayerById(state, toId);
  if (!from || !to || fromId === toId) return { ok: false, error: "Invalid trade partners." };
  if (from.tradedThisTurn) return { ok: false, error: "You already traded this turn (max 1 per turn)." };
  if (from.tradePermits <= 0 || to.tradePermits <= 0) {
    return { ok: false, error: "Both players need a Trade Permit." };
  }
  const totalProps = giveProps.length + receiveProps.length;
  if (totalProps > 5) {
    return { ok: false, error: "Rule limit: no more than 5 properties may change hands in a trade." };
  }
  if (Math.abs(cashDelta) > 1000) {
    return { ok: false, error: "Rule limit: cash in a trade cannot exceed $1B." };
  }
  if (cashDelta > 0 && from.cash < cashDelta) return { ok: false, error: `${from.name} lacks cash.` };
  if (cashDelta < 0 && to.cash < -cashDelta) return { ok: false, error: `${to.name} lacks cash.` };

  for (const pid of giveProps) {
    if (state.ownership[pid]?.ownerId !== fromId) return { ok: false, error: "Invalid offered property." };
  }
  for (const pid of receiveProps) {
    if (state.ownership[pid]?.ownerId !== toId) return { ok: false, error: "Invalid requested property." };
  }

  from.tradePermits -= 1;
  to.tradePermits -= 1;
  from.tradedThisTurn = true;
  for (const [candidate,partner] of [[from,to],[to,from]]) {
    candidate.tradePartners ??= {};
    candidate.tradePartners[partner.id] = (candidate.tradePartners[partner.id] || 0) + 1;
  }
  if (from.stats) from.stats.tradesCompleted += 1;
  if (to.stats) to.stats.tradesCompleted += 1;

  from.cash -= cashDelta;
  to.cash += cashDelta;
  const tradedStates = [...new Set([...giveProps, ...receiveProps].map((pid) => PROPERTY_MAP[pid].state))];
  const controlBefore = tradedStates.map((code) => getStateControl(state, code));
  for (const pid of giveProps) state.ownership[pid].ownerId = toId;
  for (const pid of receiveProps) state.ownership[pid].ownerId = fromId;

  addLog(
    state,
    `🤝 TRADE: ${from.name} ↔ ${to.name} (${giveProps.length} for ${receiveProps.length} properties, cash ${cashDelta >= 0 ? `${from.name} ${verb(from, "pays", "pay")} ${formatMoney(cashDelta)}` : `${to.name} ${verb(to, "pays", "pay")} ${formatMoney(-cashDelta)}`}).`,
    "trade"
  );
  tradedStates.forEach((code, i) => {
    const detail = getStateControlDetail(state, code);
    if (detail.ownerId && detail.ownerId !== "mixed" && detail.ownerId !== controlBefore[i]) {
      announceStateWin(state, detail.ownerId, code, detail.byTiebreaker);
    }
  });
  recordEvSnapshot(state);
  checkVictory(state);
  return { ok: true };
}

export function resolveLanding(state, player) {
  const tile = BOARD_TILES[player.position];
  if(state.options.tabletop){
    const outcome=tableLanding(state,player,tile)
    if(outcome)return outcome
  }
  if (tile.type === "corner") {
    if (tile.corner === "donor") {
      const pot = state.options.format==="grassroots"?25:state.donorBallPot;
      player.cash += pot;
      state.donorBallPot = 200;
      addLog(state, `🎉 ${player.name} ${verb(player, "lands", "land")} on DONOR BALL and ${verb(player, "collects", "collect")} ${formatMoney(pot)}! Banker refills pot to $200M.`, "money");
      return { kind: "info", big: true, title: "Donor Ball!", text: `You collected ${formatMoney(pot)} from the Donor Ball pile! Banker replenishes it with $200M.` };
    }
    if (tile.corner === "audit") {
      const fee = (player.approval >= 5 ? 40 : player.approval >= 0 ? 70 : 100) * (player.team?.includes("counsel") ? .5 : 1);
      return {
        kind: "audit",
        title: "FEC Audit",
        text: `Compliance auditors review your books. Based on your approval (${player.approval}), the assessment is ${formatMoney(fee)} to the Donor Ball pot.`,
        fee,
      };
    }
    if(tile.corner==='fec'&&state.options.tabletop)return {kind:'info',title:'Campaign Headquarters',text:'Check your income on the Wire. Build on any complete property set or manage your team.'}
    if (tile.corner === "fec") {
      return { kind: "info", title: "FEC Quarter", text: "You're at headquarters! You may also build on any property set you own." };
    }
    if (tile.corner === "jail") {
      return { kind: "info", title: "Just Visiting Jail", text: "Visiting Federal Detention — you can also build on any owned property set." };
    }
  }

  if (tile.type === "property") {
    const prop = PROPERTY_MAP[tile.propertyId];
    const slot = state.ownership[tile.propertyId];
    if (!slot.ownerId && !isOpenTo(state, player, tile.propertyId)) {
      return {
        kind: "info",
        nonBlocking: true,
        title: `${prop.name}: Not Open Yet`,
        text: `🔒 ${prop.shortName} isn't open yet — on your Home Loop you can only buy in the ${REGIONS[player.homeRegion].name}. Return to ${STATES[player.homeState].name} to unlock the whole map.`,
      };
    }
    if (!slot.ownerId) {
      return { kind: "buy_property", propertyId: tile.propertyId, prop };
    }
    if (slot.ownerId === player.id) {
      const canBuildAny = getSetProperties(prop.setId).some((p) => canBuildOnProperty(state, player.id, p.id).ok);
      return {
        kind: "own_property",
        propertyId: tile.propertyId,
        prop,
        canBuildAny,
      };
    }
    const owner = getPlayerById(state, slot.ownerId);
    if (slot.mortgaged) {
      return {
        kind: "info",
        title: `${prop.name} (Mortgaged)`,
        text: `${owner.name} has mortgaged this endorsement — no campaign fee is owed!`,
      };
    }
    const rent = getFeeFor(state, player, tile.propertyId);
    if (!rent) {
      const why = isMateHome(player, prop.state)
        ? `${stopState(prop).name} is your running mate's home state, so you never pay fees there.`
        : "Nobody is paying campaign fees here while the news lasts.";
      return { kind: "info", title: `${prop.name}: No Fee`, text: `${owner.name} holds this endorsement. ${why}` };
    }
    if(player.shields){player.shields--;addLog(state,`🛡️ Protection saves ${player.name} a ${formatMoney(rent)} charge at ${prop.name}.`,'special');return {kind:'info',title:'Protection used',text:'Your campaign avoided a '+formatMoney(rent)+' charge.'}}
    return {
      kind: "pay_rent",
      propertyId: tile.propertyId,
      prop,
      ownerId: owner.id,
      ownerName: owner.name,
      rent,
      hasMilitaryBase: slot.militaryBase,
    };
  }

  if (tile.type === "leak") {
    const cardId = drawCardId(state, "leaks");
    const card = getCardById("leaks", cardId);
    return { kind: "leak", card };
  }

  if (tile.type === "october") {
    const cardId = drawCardId(state, "october");
    const card = getCardById("october", cardId);
    return { kind: "october", card };
  }

  if (tile.type === "special") {
    const cardId = drawCardId(state, "special");
    const card = getCardById("special", cardId);
    return { kind: "special", card };
  }

  return { kind: "info", title: tile.label, text: tile.fullName };
}

export function advanceTurn(state) {
  if (state.phase === "ended") return;
  checkGoals(state);
  const current = getCurrentPlayer(state);
  current.tradedThisTurn = false;
  current.contestedThisTurn = false;
  current.doublesStreak = 0;

  let nextIdx = (state.turnIndex + 1) % state.players.length;
  if (nextIdx === 0) {
    if (getRoundsLeft(state) <= 1) {
      holdElection(state);
      return;
    }
    state.round += 1;
    payroll(state);
    if(state.phase==="ended")return;
    superTuesday(state);
    if (state.round === 4 && state.options.mode === "blitz") {
      for (const p of state.players) p.firstLap = false;
      addLog(state, "Blitz • Nationwide campaigning is open!", "state_win");
    }
    for (const p of state.players) {
      if (p.inquiryRound === state.round) {
        p.approval -= 5;
        addLog(state, "📰 Donor records leaked! " + p.name + " loses 5 Approval.", "approval");
      }
    }
    recordEvSnapshot(state);
    dealOpeningGoals(state);
    fadeGrudges(state);
    updateNews(state);
    scheduleConvention(state);
    if (isDebateRound(state)) scheduleDebate(state);
    const left = getRoundsLeft(state);
    if (left === 10 || left === 5) addLog(state, `🗳️ Election Day is near: ${left} rounds left!`, "state_win");
    if (left === 1) addLog(state, "🗳️ FINAL ROUND! The polls close when it ends.", "state_win");
  }
  state.turnIndex = nextIdx;
  state.rolledThisTurn = false;
  state.pendingEvent = null;
  state.phase = "rolling";
  state.turnCount += 1;
  if (state.aiTradeCooldown > 0) state.aiTradeCooldown -= 1;

  const nextPlayer = getCurrentPlayer(state);
  if (nextPlayer.out) return advanceTurn(state);
  if (nextPlayer.skipTurns > 0) {
    nextPlayer.skipTurns -= 1;
    addLog(state, `⏭️ ${nextPlayer.name} ${verb(nextPlayer, "loses", "lose")} this turn due to a prior penalty.`, "jail");
    advanceTurn(state);
  }
}
