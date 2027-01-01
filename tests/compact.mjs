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

// A roll always advances by its full value, even across multiple corners.
import {botMove} from '../js/engine/table.js'
import {movePlayerBy} from '../js/engine/rules.js'
import {isUnlocked} from '../js/engine/opening.js'
import {loadGameState,SAVE_KEY} from '../js/engine/state.js'
assert.equal(BOARD_TILES.filter(t=>t.type==='airport').length,4)
const quick=createGameState(seats,{tabletop:true,compact:true})
assert.ok(!BOARD_TILES.some(t=>t.type==='airport'))
assert.ok(!quick.decks.special.some(id=>id.endsWith('_jump')))
quick.round=5
assert.equal(isUnlocked(quick,'travel'),false)
quick.goldFace='Charter'
for(const player of quick.players){
 for(let start=0;start<40;start++){
  player.position=start
  const steps=player.isAI?botMove(quick,player,13):13
  movePlayerBy(quick,player,steps)
  assert.equal(player.position,(start+13)%40)
  assert.equal(player.direction,1)
  assert.equal(player.turnAt,undefined)
 }
}
quick.players[0].direction=-1
quick.players[0].turnAt={corner:10,dir:-1,offset:10}
quick.decks.special.push('spec_donor_jump')
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key===SAVE_KEY?JSON.stringify(quick):null}})
const resumed=loadGameState()
delete globalThis.localStorage
assert.equal(resumed.players[0].direction,1)
assert.equal(resumed.players[0].turnAt,undefined)
assert.ok(!resumed.decks.special.includes('spec_donor_jump'))

// With nobody at 270, Quick Play ends after its last round and the leader wins.
import {QUICK_PLAY_ROUNDS,getStandings} from '../js/engine/state.js'
import {advanceTurn} from '../js/engine/rules.js'
import {rulebook} from '../js/ui/table.js'
const timed=createGameState(seats,{tabletop:true,compact:true,electionRound:QUICK_PLAY_ROUNDS,runningMates:false})
timed.phase='rolling'
timed.round=QUICK_PLAY_ROUNDS-1
timed.turnIndex=timed.players.length-1
advanceTurn(timed)
assert.equal(timed.round,QUICK_PLAY_ROUNDS)
assert.equal(timed.phase,'rolling')
timed.turnIndex=timed.players.length-1
advanceTurn(timed)
assert.equal(timed.phase,'ended')
assert.equal(timed.endReason,'election_day')
assert.equal(timed.winnerId,getStandings(timed)[0].p.id)
assert.match(rulebook(timed.options),/after round 30/)
assert.match(rulebook({compact:true,electionRound:0}),/No round limit/)

// Training quotes real Quick Play numbers.
import {lessons} from '../js/edition.js'
import {PROPERTY_MAP} from '../js/data/properties.js'
selectBoard(true,true)
const stop=code=>PROPERTIES.find(x=>x.members.includes(code))
assert.ok(lessons[1][1].includes('$'+PROPERTY_MAP[stop('MD').id].cost+'M'))
assert.ok(lessons[1][1].includes(stopState(stop('MD')).ev+' electoral votes'))
assert.equal(stopState(stop('ME')).ev,11)
assert.ok(lessons[2][1].includes('you now have '+(stopState(stop('CT')).ev+stopState(stop('ME')).ev)))
assert.equal(STATES.ME.ev,4)
assert.ok(lessons[4][1].includes('round '+QUICK_PLAY_ROUNDS))
