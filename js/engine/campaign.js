import {stopState} from '../data/table.js'
import { STATES } from "../data/states.js";
import { getStateProperties } from "../data/properties.js";
import { calculatePlayerEV, getStateControl } from "./state.js";

export const pieces = [
  "Eagle", "Fox", "Bison", "Bear", "Rocket", "Liberty",
  "Top hat", "Train", "Capitol", "Megaphone", "Campaign bus", "Boot"
];

export const powers = {
  senator: ["Backroom deal", "+2 trade permits", "tradePermits", 2],
  representative: ["District drive", "+$100M", "cash", 100],
  tech_mogul: ["Viral campaign", "+3 Approval", "approval", 3],
  public_organizer: ["Small donors", "$80M plus $5M per positive Approval", "cash", 80],
  populist: ["Mass rally", "+4 Approval", "approval", 4],
  military_leader: ["Rapid response", "+1 Protest card", "protestCards", 1],
  governor: ["Executive clemency", "+1 Pardon card", "pardonCards", 1],
  civil_rights: ["Coalition drive", "+2 Approval and +1 trade permit", "approval", 2]
};

export function usePower(state, player) {
  if (state.round < player.powerReady) return false;
  const [, , key, amount] = powers[player.careerId];
  player[key] += amount;
  if (player.careerId === "public_organizer") player.cash += 5 * Math.max(0, player.approval);
  if (player.careerId === "civil_rights") player.tradePermits++;
  player.powerReady = state.round + 5;
  return true;
}

// Evaluate the actual match rules without mutating the board.
export function forecast(state, player, prop) {
  const ownership = {...state.ownership, [prop.id]: {ownerId: player.id}};
  const winner = getStateControl({...state, ownership}, prop.state);
  const open = getStateProperties(prop.state).filter(p => !ownership[p.id].ownerId).length;
  if (winner === player.id && getStateControl(state, prop.state) === player.id) return "No new EV · you already win " + stopState(prop).name + " (" + stopState(prop).ev + " EV)";
  if (winner === player.id) return "+" + stopState(prop).ev + " EV now";
  if (state.options.tabletop && getStateProperties(prop.state).length > 1 && (!winner || winner === "mixed")) return "0 EV now · hold 2 of 3 offices to win all " + STATES[prop.state].ev + " EV";
  return "0 EV now · " + (open ? open + " open after purchase · " + STATES[prop.state].ev + " EV once filled · " + (state.options.tabletop?"2 of 3 offices wins, governor breaks a 3-way split":state.options.swingStates?"most offices wins":"own all offices") :
    winner === "mixed" ? "split state" : "a rival wins this state");
}

export function pathToWin(state, player) {
  const needed = state.targetEV - calculatePlayerEV(state, player.id).ev;
  const picks = [];
  let total = 0;
  const options = Object.values(STATES).flatMap(st => {
    const props = getStateProperties(st.code);
    const open = props.filter(p => !state.ownership[p.id].ownerId);
    if (!open.length || open[0].state !== st.code) return [];
    const ownership = {...state.ownership};
    for (const p of open) ownership[p.id] = {ownerId:player.id};
    if (getStateControl({...state,ownership}, st.code) !== player.id) return [];
    return [{...stopState(open[0]), count:open.length}];
  }).sort((a,b) => b.ev/b.count - a.ev/a.count);
  for (const st of options) {
    if (total >= needed) break;
    picks.push(st);
    total += st.ev;
  }
  return {needed, picks, total};
}

export const cast = [
  ["Maya Brooks", "senator", 8], ["Theo Park", "tech_mogul", 4],
  ["Rosa Vega", "public_organizer", 9], ["Eli Baker", "governor", 11],
  ["June Watts", "representative", 10], ["Andre Reed", "civil_rights", 5],
  ["Robin Flynn", "populist", 1], ["Sam Grant", "military_leader", 0]
];

export const characterOf = (careerId) => {
  const [name, , piece] = cast.find((c) => c[1] === careerId);
  return { name, piece };
};
