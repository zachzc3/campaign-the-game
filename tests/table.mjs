import assert from 'node:assert/strict'
import {BOARD_TILES,CORNER_INDICES} from '../js/data/board.js'
import {PROPERTIES,PROPERTY_SETS,getStateProperties} from '../js/data/properties.js'
import {STATES} from '../js/data/states.js'
import {getHomeStatePool,REGIONS} from '../js/data/regions.js'
import {faces,ladder,selectBoard,wrap} from '../js/data/table.js'
import {createGameState,calculatePlayerEV,getPropertyRent} from '../js/engine/state.js'
import {movePlayerBy,buyProperty,resolveLanding} from '../js/engine/rules.js'
import {tileAfter} from '../js/engine/routes.js'
import {planElectionNight} from '../js/engine/electionnight.js'
import {forecastRace} from '../js/engine/advanced.js'
import {campaignDie,invest,airfields} from '../js/engine/table.js'
import {edition} from '../js/edition.js'
const seats=[{careerId:'senator'},{careerId:'governor'}]
const s=createGameState(seats,{tabletop:true,homeStart:false})
assert.equal(PROPERTIES.length,51)
assert.equal(Object.keys(PROPERTY_SETS).length,17)
assert.equal(BOARD_TILES.length,64)
assert.equal(new Set(BOARD_TILES.filter(t=>t.propertyId).map(t=>t.propertyId)).size,51)
assert.equal(BOARD_TILES.filter(t=>t.type==='airport').length,4)
assert.equal(BOARD_TILES.filter(t=>t.type==='news').length,2)
assert.equal(new Set(Object.values(REGIONS).flatMap(r=>r.states)).size,51)
for(const year of [1960,1980,1992,2000,2008,2016,2024]){
 edition(year)
 for(const r of Object.keys(REGIONS))assert.ok(getHomeStatePool(r).length,year+' '+r)
 for(const code in STATES)assert.equal(ladder(code).at(-1),STATES[code].ev)
}
edition()
const p=s.players[0]
s.phase='rolling'
const ca=getStateProperties('CA')[0].id
// Winner-take-all: one purchase wins every California vote, priced like a fully built state
assert.equal(PROPERTIES.find(x=>x.id===ca).cost,635)
assert.equal(buyProperty(s,p.id,ca).gainedEV,55)
assert.equal(calculatePlayerEV(s,p.id).ev,55)
s.turnCount++
assert.equal(invest(s,p,ca),false)
assert.equal(planElectionNight({...s,winnerId:p.id}).calls[0].ev,55)
assert.equal(Math.round(forecastRace(s).rows.reduce((n,r)=>n+r.projected,0)),538)
const rent=getPropertyRent(s,ca)
for(const k of ['OR','WA'])s.ownership[getStateProperties(k)[0].id].ownerId=p.id
assert.equal(getPropertyRent(s,ca),Math.round(1.25*rent))
for(const dir of [1,-1])for(let i=0;i<64;i++){
 p.position=i;p.direction=dir
 assert.equal(tileAfter(p,64),i)
 assert.equal(tileAfter(p,7),wrap(i+dir*7))
}
p.position=14;p.direction=1;p.turnAt={corner:16,dir:-1,offset:0}
movePlayerBy(s,p,5)
assert.equal(p.position,13)
p.position=48;p.turnAt={corner:48,dir:1,offset:16}
movePlayerBy(s,p,2)
assert.equal(p.position,2)
p.position=BOARD_TILES.findIndex(t=>t.type==='airport')
assert.equal(airfields(p).length,3)
assert.equal(resolveLanding(s,p).kind,'airport')
const rolled=new Set()
for(let n=0;n<250;n++){campaignDie(s,p);rolled.add(s.goldFace)}
assert.equal(rolled.size,faces.length)
const old=createGameState(seats,{homeStart:false})
assert.equal(BOARD_TILES.length,80)
assert.equal(PROPERTIES.length,63)
assert.equal(getStateProperties('CA').length,3)
assert.equal(CORNER_INDICES.jail,13)
assert.equal(old.players[0].position,0)
selectBoard(true)
assert.equal(BOARD_TILES.length,64)
console.log('Tabletop scoring, corners, routes, gold die and Legacy switching passed')
