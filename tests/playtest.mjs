import assert from 'node:assert/strict'
import {getStateProperties} from '../js/data/properties.js'
import {createGameState,calculatePlayerEV,getStateControl} from '../js/engine/state.js'
import {superTuesday} from '../js/engine/dropout.js'
import {holdDebate} from '../js/engine/debate.js'
import {forecast} from '../js/engine/campaign.js'
import {renderDebateBidBody} from '../js/ui/render.js'
const s=createGameState([{careerId:'senator'},{careerId:'tech_mogul'},{careerId:'representative'}],{tabletop:true,homeStart:false,electionRound:60})
const [me,max,monty]=s.players
for(const slot of Object.values(s.ownership))slot.ownerId=null
const tx=getStateProperties('TX'); const gov=tx.find(p=>p.role==='governor'); const mayors=tx.filter(p=>p.role!=='governor')
s.ownership[gov.id].ownerId=me.id; s.ownership[mayors[0].id].ownerId=max.id; s.ownership[mayors[1].id].ownerId=monty.id
assert.equal(getStateControl(s,'TX'),me.id,'governor breaks the 1-1-1 split')
// Make Monty last: give me and Max other states
const ca=getStateProperties('CA'); s.ownership[ca[0].id].ownerId=me.id; s.ownership[ca[1].id].ownerId=me.id
const fl=getStateProperties('FL'); fl.forEach(p=>s.ownership[p.id].ownerId=max.id)
s.round=30
const d=superTuesday(s); assert.equal(d.playerId,monty.id)
assert.equal(getStateControl(s,'TX'),me.id,'Texas stays mine while the reopened office is empty')
s.ownership[mayors[1].id].ownerId=max.id
assert.equal(getStateControl(s,'TX'),max.id,'Max takes Texas by buying the reopened office (2 of 3)')
s.ownership[mayors[1].id].ownerId=null
assert.equal(getStateControl(s,'TX'),me.id)
// Debate leaves Monty out
s.pendingDebate={number:4,topic:'Jobs'}
const r=holdDebate(s,{[me.id]:0,[max.id]:100})
assert.equal(r.entries.length,2); assert.ok(!r.entries.some(e=>e.playerId===monty.id))
assert.equal(r.entries.find(e=>e.playerId===me.id).approvalChange,-2,'last place now penalized among the two who are in')
s.pendingDebate={number:5,topic:'Jobs'}
assert.ok(!renderDebateBidBody(s,me).includes(monty.name))
// Labels
const pa=getStateProperties('PA'); pa.forEach(p=>s.ownership[p.id].ownerId=null)
s.ownership[pa[0].id].ownerId=me.id; s.ownership[pa[1].id].ownerId=me.id
assert.match(forecast(s,me,pa[2]),/^No new EV · you already win Pennsylvania/)
s.ownership[pa[1].id].ownerId=null
assert.match(forecast(s,me,pa[1]),/^\+20 EV now/)
console.log('playtest fixes ok')
