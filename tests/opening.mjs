import assert from 'node:assert/strict'
import {createGameState,DEFAULT_OPTIONS,GUIDED_OPTIONS} from '../js/engine/state.js'
import {isUnlocked,getOpeningTip} from '../js/engine/opening.js'
import {getContestBlock} from '../js/engine/contest.js'
import {advanceTurn} from '../js/engine/rules.js'
import {renderGameShell} from '../js/ui/render.js'
const seats=[{name:'You',careerId:'senator'},{careerId:'tech_mogul',isAI:true,personalityId:'random'},{careerId:'military_leader',isAI:true,personalityId:'random'}]
const s=createGameState(seats,{...DEFAULT_OPTIONS,...GUIDED_OPTIONS,tabletop:true})
assert.equal(s.targetEV,270)
assert.equal(s.options.electionRound,60)
assert.equal(createGameState(seats,{mode:"blitz",targetEV:180}).targetEV,270)
assert.ok(!s.pregameQueue.some(x=>x.type==='choose_goal'),'no goal before the first roll')
s.pregameQueue=[];s.phase='rolling';s.turnIndex=0
const you=s.players[0]
const has=id=>renderGameShell(s).includes(`id="${id}"`)
const shown=()=>['path-win','btn-open-props','strategy','btn-open-trade','travel','btn-open-contest','btn-upgrade-net','btn-open-build'].filter(has)
const nextRound=()=>{for(let i=0;i<3;i++)advanceTurn(s)}
assert.deepEqual(shown(),['path-win','btn-open-props'])
assert.match(getOpeningTip(s).text,/First to 270/)
for(const p of s.players)assert.match(getContestBlock(s,p),/round 4/,'bots wait too')
nextRound()
assert.equal(s.round,2)
assert.deepEqual(shown(),['path-win','btn-open-props','strategy','btn-open-trade'])
assert.ok(s.players.every(p=>!p.goal&&!p.goalOffers.length))
nextRound()
assert.ok(has('travel'))
assert.equal(you.goalOffers.length,2,'the human picks from two goals')
assert.ok(s.players.slice(1).every(p=>p.goal),'bots choose at once')
nextRound()
assert.ok(has('btn-open-contest'))
assert.equal(getContestBlock(s,you),null)
nextRound()
assert.equal(getOpeningTip(s),null)
you.laps=1
assert.ok(has('btn-upgrade-net'),'networking appears after the first payday')
// Every other mode opens with everything available
const full=createGameState(seats,{...DEFAULT_OPTIONS,tabletop:true})
assert.ok(full.pregameQueue.some(x=>x.type==='choose_goal'))
for(const f of ['hq','trade','goals','travel','contests'])assert.ok(isUnlocked(full,f))
full.phase='rolling';full.turnIndex=0
for(const id of ['strategy','btn-open-trade','btn-open-contest','btn-upgrade-net','btn-open-build'])assert.ok(renderGameShell(full).includes(`id="${id}"`),id)
console.log('Guided play opening unlocks on schedule')
