import assert from "node:assert/strict";
import {createGameState} from "../js/engine/state.js";
import {advanceTurn} from "../js/engine/rules.js";
import {forecast, powers, usePower, pathToWin} from "../js/engine/campaign.js";
import {getStateProperties} from "../js/data/properties.js";

const configs = [{careerId:"senator",piece:4},{careerId:"governor"}];
const state = createGameState(configs,{mode:"blitz"});
assert.equal(state.players[0].piece,4);
const p = state.players[0];
state.phase = "rolling";
p.inquiryRound = 4;
const before = p.approval;
for (let i=0;i<6;i++) advanceTurn(state);
assert.equal(state.round,4);
assert.equal(p.approval,before-5);
assert.ok(state.players.every(x=>!x.firstLap));
assert.ok(createGameState(configs,{openNation:true}).players.every(x=>!x.firstLap));
const ca = getStateProperties("CA");
for (const prop of ca) state.ownership[prop.id].ownerId = null;
assert.match(forecast(state,p,ca[0]),/^0 EV/);
state.ownership[ca[0].id].ownerId = p.id;
state.ownership[ca[1].id].ownerId = p.id;
assert.match(forecast(state,p,ca[2]),/^\+55 EV/);
assert.ok(pathToWin(state,p).picks.some(x=>x.code==="CA"));
assert.equal(state.ownership[ca[2].id].ownerId,null);
for (const careerId of Object.keys(powers)) {
  const candidate = {...p,careerId};
  assert.ok(usePower(state,candidate));
  assert.ok(!usePower(state,candidate));
  assert.ok(usePower({...state,round:9},candidate));
}
