import assert from 'node:assert/strict'
import {createGameState,calculatePlayerEV,checkVictory} from '../js/engine/state.js'
import {BOARD_TILES} from '../js/data/board.js'
import {PROPERTIES,getStateProperties} from '../js/data/properties.js'
import {STATES} from '../js/data/states.js'
import {selectBoard,stopState,wrap} from '../js/data/table.js'
import {forecast} from '../js/engine/campaign.js'
const seats=[{name:'You',careerId:'senator'},{name:'Rival',careerId:'tech_mogul',isAI:true}]
const s=createGameState(seats,{tabletop:true,compact:true,electionRound:0})
const p=s.players[0]
assert.equal(BOARD_TILES.length,40)
assert.equal(wrap(-1),39)
assert.equal(PROPERTIES.length,28)
assert.deepEqual(PROPERTIES.flatMap(x=>x.members).sort(),Object.keys(STATES).sort())
for(const slot of Object.values(s.ownership))slot.ownerId=null
let total=0
for(const prop of PROPERTIES){
 const {ev}=stopState(prop)
 assert.equal(forecast(s,p,prop),'+'+ev+' EV now')
 for(const code of prop.members) assert.deepEqual(getStateProperties(code),[prop])
 s.ownership[prop.id].ownerId=p.id
 total+=ev
 assert.equal(calculatePlayerEV(s,p.id).ev,total)
 assert.equal(checkVictory(s)?.id,total>=270?p.id:undefined)
}
assert.equal(total,538)
selectBoard(true)
assert.equal(BOARD_TILES.length,80)
assert.equal(PROPERTIES.length,63)
assert.equal(wrap(-1),79)
