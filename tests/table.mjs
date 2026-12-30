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
assert.equal(PROPERTIES.length,63)
assert.equal(Object.keys(PROPERTY_SETS).length,14)
const setEV=Object.fromEntries(Object.values(PROPERTY_SETS).map(x=>[x.name,new Set(PROPERTIES.filter(q=>q.setId===x.id).map(q=>q.state))]).map(([n,c])=>[n,[...c].reduce((a,k)=>a+STATES[k].ev,0)]))
assert.deepEqual(setEV,{'Northeast Set':33,'New York Set':43,'Pennsylvania Set':36,'Carolina Set':37,'Florida Set':45,'Deep South Set':29,'Texas Set':51,'Midwest Set':42,'Great Lakes Set':36,'Illinois Set':41,'North Set':27,'Southwest Set':37,'California Set':55,'Northwest Set':26})
assert.equal(BOARD_TILES.length,80)
assert.equal(new Set(BOARD_TILES.filter(t=>t.propertyId).map(t=>t.propertyId)).size,63)
for(let i=0;i<80;i+=20)assert.equal(BOARD_TILES[i].type,'corner')
assert.equal(s.players[0].position,CORNER_INDICES.fec)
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
// Winner-take-all with most offices: two of California's three offices win all 55 votes
const cal=getStateProperties('CA').map(x=>x.id)
assert.equal(cal.length,3)
assert.equal(buyProperty(s,p.id,cal[0]).gainedEV||0,0)
assert.equal(calculatePlayerEV(s,p.id).ev,0)
const rival=s.players[1],third=s.players[2]||{id:'p_third'}
buyProperty(s,rival.id,cal[1])
assert.equal(calculatePlayerEV(s,rival.id).ev,0)
// One office each: the governor (cal[0]) breaks the tie once all three are held
s.ownership[cal[2]].ownerId=third.id
assert.equal(calculatePlayerEV(s,p.id).ev,55)
s.ownership[cal[2]].ownerId=null
assert.equal(buyProperty(s,rival.id,cal[2]).gainedEV,55)
assert.equal(calculatePlayerEV(s,rival.id).ev,55)
assert.equal(calculatePlayerEV(s,p.id).ev,0)
s.ownership[cal[1]].ownerId=p.id
s.ownership[cal[2]].ownerId=p.id
assert.equal(calculatePlayerEV(s,p.id).ev,55)
s.turnCount++
assert.equal(invest(s,p,ca),false)
assert.equal(planElectionNight({...s,winnerId:p.id}).calls[0].ev,55)
assert.equal(Math.round(forecastRace(s).rows.reduce((n,r)=>n+r.projected,0)),538)
const ak=getStateProperties('AK')[0].id
s.ownership[ak].ownerId=p.id
const rent=getPropertyRent(s,ak)
for(const k of ['HI','OR','WA'])s.ownership[getStateProperties(k)[0].id].ownerId=p.id
assert.equal(getPropertyRent(s,ak),Math.round(1.25*rent))
for(const dir of [1,-1])for(let i=0;i<80;i++){
 p.position=i;p.direction=dir
 assert.equal(tileAfter(p,80),i)
 assert.equal(tileAfter(p,7),wrap(i+dir*7))
}
p.position=18;p.direction=1;p.turnAt={corner:20,dir:-1,offset:0}
movePlayerBy(s,p,5)
assert.equal(p.position,17)
p.position=60;p.turnAt={corner:60,dir:1,offset:20}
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
assert.equal(BOARD_TILES.length,80)
console.log('Tabletop scoring, corners, routes, gold die and Legacy switching passed')
