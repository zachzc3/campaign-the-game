import assert from 'node:assert/strict'
import {useStream} from '../js/random.js'
import {createGameState, DEFAULT_OPTIONS, GUIDED_OPTIONS, drawStartingOffers, getPurchasePrice, getNetworkingIncome} from '../js/engine/state.js'
import {getContestBonuses} from '../js/engine/contest.js'
import {PROPERTY_MAP, getStateProperties} from '../js/data/properties.js'
import {STATES} from '../js/data/states.js'

function deal(seed){
  const options={...DEFAULT_OPTIONS,...GUIDED_OPTIONS,tabletop:true,seed}
  useStream(options)
  const state=createGameState([{careerId:'senator'},{careerId:'tech_mogul'},{careerId:'military_leader'}],options)
  const offers=drawStartingOffers(state,4)
  const codes=offers.map(id=>PROPERTY_MAP[id].state)
  assert.equal(new Set(codes).size,4)
  assert.ok(STATES[codes[0]].ev>=8 && STATES[codes[0]].ev<=12)
  assert.equal(STATES[codes[1]].propsRequired,3)
  return {state,offers}
}
for(let i=0;i<100;i++) assert.deepEqual(deal('daily-'+i).offers,deal('daily-'+i).offers)
const {state:s}=deal('contest')
const [me,rival]=s.players
for(const slot of Object.values(s.ownership))slot.ownerId=null
const office=code=>getStateProperties(code)[0].id
const target=office('MI')
s.ownership[target].ownerId=rival.id
const attack=()=>getContestBonuses(s,me,target).attack
const baseline=attack()
for(const code of ['OH','WI','IN'])s.ownership[office(code)].ownerId=me.id
assert.equal(attack(),baseline+1)
me.adsTarget=rival.id
me.adsTurn=s.turnCount
assert.equal(attack(),baseline+3)
s.turnCount++
assert.equal(attack(),baseline+1)
const payday=getNetworkingIncome(me,s)
const price=getPurchasePrice(s,me,target)
me.skills={finance:1,field:1}
assert.equal(getNetworkingIncome(me,s),payday+40)
assert.equal(getPurchasePrice(s,me,target),Math.round(price*.95))
console.log('100 repeatable opening deals, regional support, ads and training passed')
