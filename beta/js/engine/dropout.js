// Super Tuesday: on the long Tabletop board the last-place campaign drops out until two finalists remain,
// so one of them can reach a majority. Their endorsements reopen and their donors split between the rest.
import { addLog, formatMoney, getStandings, getStateControl, recordEvSnapshot } from "./state.js";
import { getStateProperties } from "../data/properties.js";
import { STATES } from "../data/states.js";

export const SUPER_TUESDAY_ROUND = 30;

// Rounds at which a campaign drops out (one per round listed); none outside the long Tabletop game
export function dropoutRounds(state) {
  const o = state.options || {};
  if (!o.tabletop || o.superTuesday === false || !(o.electionRound >= 40)) return [];
  const drops = Math.max(0, state.players.length - 2);
  return Array.from({ length: drops }, (_, i) => Math.max(10, SUPER_TUESDAY_ROUND - 10 * (drops - 1 - i)));
}

export function nextDropoutRound(state) {
  const out = state.players.filter((p) => p.out).length;
  return dropoutRounds(state)[out] ?? null;
}

export function superTuesday(state) {
  const due = dropoutRounds(state).filter((r) => r <= state.round).length;
  if (state.players.filter((p) => p.out).length >= due) return null;
  const standings = getStandings(state).filter((r) => !r.p.out);
  if (standings.length <= 2) return null;
  const { p: last, ev } = standings.at(-1);
  // States the others won stay theirs while the dropped campaign's office there is empty
  state.stKeepers ||= {};
  for (const code of Object.keys(STATES)) {
    const winner = getStateControl(state, code);
    if (winner && winner !== "mixed" && winner !== last.id && getStateProperties(code).some((p) => state.ownership[p.id].ownerId === last.id)) state.stKeepers[code] = winner;
  }
  let released = 0;
  for (const slot of Object.values(state.ownership)) {
    if (slot.ownerId !== last.id) continue;
    Object.assign(slot, { ownerId: null, centers: 0, hasHQ: false, militaryBase: false, mortgaged: false, influence: 0, contestedRound: null });
    released++;
  }
  const rest = state.players.filter((p) => !p.out && p.id !== last.id);
  const share = Math.floor(Math.max(0, last.cash) / rest.length / 5) * 5;
  for (const p of rest) p.cash += share;
  Object.assign(last, { out: true, outRound: state.round, cash: 0, tradePermits: 0, inJail: false, skipTurns: 0 });
  state.dropout = { playerId: last.id, name: last.name, ev, released, share, round: state.round, remaining: rest.map((p) => p.name) };
  addLog(
    state,
    `🗳️ SUPER TUESDAY! ${last.name} ${last.name === "You" ? "drop" : "drops"} out in last place with ${ev} EV. ${released} endorsement${released === 1 ? "" : "s"} reopen${share ? `, and ${formatMoney(share)} in donor money goes to each remaining campaign` : ""}.`,
    "state_win"
  );
  recordEvSnapshot(state);
  return state.dropout;
}
