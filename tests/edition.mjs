import assert from 'node:assert/strict'
import {edition,track} from '../js/edition.js'
import {STATES} from '../js/data/states.js'
import {createGameState} from '../js/engine/state.js'
import {useStream,random} from '../js/random.js'
import {getStateProperties} from '../js/data/properties.js'
import {planElectionNight} from '../js/engine/electionnight.js'
for(const [year,tx] of [[2008,34],[2024,40],[2016,38]]){
  edition(year)
  assert.equal(Object.values(STATES).reduce((a,s)=>a+s.ev,0),538)
  assert.equal(STATES.TX.ev,tx)
}
function deal(){
  const opts={seed:'rain'}
  useStream(opts)
  return createGameState([{careerId:'senator'},{careerId:'governor'}],opts)
}
const a=deal(),b=deal()
assert.deepEqual(a.decks,b.decks)
assert.deepEqual(a.ownership,b.ownership)
useStream(a.options)
const saved={...a.options}
const roll=random()
useStream(saved)
assert.equal(random(),roll)
const p=a.players[0]
p.pledge='Big Tent'
const cash=p.cash
for(const code of ['WI','NV','NJ','VA'])a.ownership[getStateProperties(code)[0].id].ownerId=p.id
track(a)
track(a)
assert.equal(p.cash,cash+150)
assert.ok(a.calls.some(c=>c.code==='WI'))
a.endReason='election_day'
a.winnerId=p.id
assert.ok(planElectionNight(a).calls.some(c=>c.code==='NV'))
