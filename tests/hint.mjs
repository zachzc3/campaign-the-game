import assert from 'node:assert/strict'
import {createGameState,calculatePlayerEV,getStandings} from '../js/engine/state.js'
import {PROPERTIES} from '../js/data/properties.js'
import {stopState} from '../js/data/table.js'
import {suggestContest,getContestCost} from '../js/engine/contest.js'

const s=createGameState([{name:'You',careerId:'senator'},{name:'Rival',careerId:'tech_mogul',isAI:true}],{tabletop:true,compact:true,electionRound:30,gradual:true})
const [me,rival]=s.players
const give=(codes,id)=>codes.split(' ').forEach(code=>{s.ownership[PROPERTIES.find(p=>p.members.includes(code)).id].ownerId=id})
Object.assign(s,{phase:'rolling',round:20})
Object.assign(me,{cash:3000,approval:0,homeState:null,firstLap:false})
Object.assign(rival,{approval:0,homeState:null})
for(const slot of Object.values(s.ownership))slot.ownerId=null

// Plenty of stops still open: keep buying
give('CA TX',rival.id)
assert.equal(suggestContest(s,me),null)

// Everything claimed except NM, VA and WY, with the player short of 270
for(const slot of Object.values(s.ownership))slot.ownerId=rival.id
give('NM VA WY',null)
give('FL NY PA IL OH MI NC NJ AL',me.id)
const ev=calculatePlayerEV(s,me.id).ev
assert.ok(ev<270)
const before=JSON.stringify(s)
const pick=suggestContest(s,me)
assert.equal(JSON.stringify(s),before) // only looks, never changes the game
assert.equal(pick.ownerId,rival.id)
assert.equal(pick.cost,getContestCost(s,me,pick.propertyId))
assert.equal(pick.gain,stopState(PROPERTIES.find(p=>p.id===pick.propertyId)).ev)

// A contest that reaches 270 beats a bigger haul elsewhere, and is flagged as the winner
give('GA WA',me.id)
give('MN',me.id)
const near=calculatePlayerEV(s,me.id).ev
const win=suggestContest(s,me)
assert.equal(win.wins,near+win.gain>=270)
assert.ok(win.wins)

// Short of cash, unpopular, already contested, or too early: no suggestion
const none=(obj,key,value)=>{const old=obj[key];obj[key]=value;assert.equal(suggestContest(s,me),null,key);obj[key]=old}
none(me,'cash',600)
none(me,'approval',-9)
none(me,'contestedThisTurn',true)
none(s,'round',3)
assert.ok(getStandings(s).length===2&&suggestContest(s,me))
console.log('Contest hints appear only when a game has stalled')
