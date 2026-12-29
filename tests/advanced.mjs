import assert from 'node:assert/strict'
import {begin,configure,formats,eras,forecastRace,payroll,races} from '../js/engine/advanced.js'
import {createGameState,getStandings,getBuildCost} from '../js/engine/state.js'
import {advanceTurn} from '../js/engine/rules.js'
import {edition,track} from '../js/edition.js'
import {stops} from '../js/data/trail.js'
import {STATES} from '../js/data/states.js'
import {useStream} from '../js/random.js'
import {archive,career} from '../js/library.js'
const store=new Map()
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
const players=['senator','governor','tech_mogul','military_leader'].map((careerId,i)=>({name:'Player '+i,careerId,isAI:i!==0}))
function play(format,extra={}){
 const o=configure({advanced:true,format,era:2016,seed:'test',...extra})
 useStream(o)
 const s=createGameState(players,o)
 useStream(s.options)
 begin(s)
 s.phase='rolling'
 return s
}
assert.deepEqual(Object.keys(stops).sort(),Object.keys(STATES).sort())
for(const year of Object.keys(eras)){
 edition(year==='2028'?2024:year)
 const votes=Object.values(STATES).reduce((a,x)=>a+x.ev,0)
 assert.equal(votes,year==='1960'?537:538)
 const s=play('classic',{era:Number(year)})
 const before=s.options.cursor
 const result=forecastRace(s)
 assert.equal(s.options.cursor,before)
 assert.equal(Math.round(result.rows.reduce((v,x)=>v+x.projected,0)),votes)
 assert.ok(Math.abs(1-result.rows.reduce((v,x)=>v+x.chance,0))<1e-8)
}
edition()
for(const format of Object.keys(formats)){
 const s=play(format)
 if(format==='money')assert.ok(s.players.every(p=>p.cash===5000))
 if(format==='swing')assert.ok(getStandings(s).every(r=>r.statesWon.length>=5))
 for(let i=0;i<400&&s.phase!=='ended';i++)advanceTurn(s)
 assert.equal(s.phase,'ended',format)
 if(format==='sudden')assert.equal(s.players.length,2)
 track(s);track(s)
 assert.ok(s.summary)
}
const s=play('express'),p=s.players[0]
p.team=['field','manager','press']
const balance=p.cash
s.round=2;payroll(s)
assert.equal(balance-p.cash,42)
p.caseDue=3;p.clearChance=0
s.round=3;const approval=p.approval;payroll(s)
assert.equal(p.approval,approval-2)
for(let stage=0;stage<races.length;stage++){
 const c=career()
 assert.equal(c.stage,stage)
 const game=play('classic',{career:c})
 for(const item of Object.values(game.ownership))item.ownerId='p0'
 game.phase='ended';game.winnerId='p0';game.started=stage+1;track(game)
 assert.equal(career().stage,stage+1)
}
assert.ok(archive().length>=8)
console.log('Passed 9 eras, 11 formats, 8 career stages, 51 jurisdictions and staff effects')
