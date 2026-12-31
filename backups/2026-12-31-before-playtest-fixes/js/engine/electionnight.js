import {votes} from '../data/table.js'
import { REGION_OF, REGIONS } from "../data/regions.js";
// Works out the order states are called on Election Night (pure, no DOM)

import { STATES } from "../data/states.js";
import { calculatePlayerEV } from "./state.js";

// Keeps the race tight: each call goes to whoever trails, smallest states first, and the
// winner's biggest state is held for last. Returns { calls, decisiveIndex, clinched, uncalled }.
export function planElectionNight(state) {
  const remaining = {};
  const totals = {};
  const claimed = new Set();
  for (const p of state.players) {
    totals[p.id] = 0;
    remaining[p.id] = calculatePlayerEV(state, p.id)
      .statesWon.map((code) => ({ code, ev: votes(state,code), playerId: p.id }))
      .sort((a, b) => a.ev - b.ev);
    remaining[p.id].forEach((s) => claimed.add(s.code));
  }

  const finale = remaining[state.winnerId]?.pop();
  const calls = [];
  for (;;) {
    const next = state.players
      .filter((p) => remaining[p.id].length)
      .sort((a, b) => totals[a.id] - totals[b.id])[0];
    if (!next) break;
    const call = remaining[next.id].shift();
    totals[next.id] += call.ev;
    calls.push(call);
  }
  if (finale) calls.push(finale);
  if(state.endReason==="election_day"){
    const order=Object.keys(REGIONS);
    calls.sort((a,b)=>order.indexOf(REGION_OF[a.code])-order.indexOf(REGION_OF[b.code]));
  }

  // The race is decided once no rival could catch the winner with every state still uncalled
  const running = Object.fromEntries(state.players.map((p) => [p.id, 0]));
  let left = calls.reduce((sum, c) => sum + c.ev, 0);
  let decisiveIndex = calls.length - 1;
  let clinched = false;
  for (let i = 0; i < calls.length; i++) {
    running[calls[i].playerId] += calls[i].ev;
    left -= calls[i].ev;
    const bestRival = Math.max(...state.players.filter((p) => p.id !== state.winnerId).map((p) => running[p.id]));
    if (running[state.winnerId] > bestRival + left) {
      decisiveIndex = i;
      clinched = true;
      break;
    }
  }

  return { calls, decisiveIndex, clinched, uncalled: Object.keys(STATES).filter((code) => !claimed.has(code)) };
}
