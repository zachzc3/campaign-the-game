import assert from 'node:assert/strict'
import {createGameState,DEFAULT_OPTIONS,GUIDED_OPTIONS} from '../js/engine/state.js'
import {aiBuyStartingOffers,aiShouldBuyProperty} from '../js/engine/ai.js'
const seats=[{name:'You',careerId:'senator'},{careerId:'tech_mogul',isAI:true,personalityId:'builder'},{careerId:'military_leader',isAI:true,personalityId:'brawler'}]
const game=aiDifficulty=>createGameState(seats,{...DEFAULT_OPTIONS,...GUIDED_OPTIONS,tabletop:true,homeStart:false,aiDifficulty})
assert.equal(GUIDED_OPTIONS.aiDifficulty,'casual')
const states=['ak_gov','nd_gov','wy_gov']
const owned=(s,p)=>Object.values(s.ownership).filter(x=>x.ownerId===p.id).length
const rate=level=>{
  const s=game(level),n=3000
  let yes=0
  for(let i=0;i<n;i++)if(aiShouldBuyProperty(s,s.players[1],'nd_gov'))yes++
  return yes/n
}
// A one-office state wins votes at once, so tougher bots always take it
assert.equal(rate('competitive'),1)
assert.equal(rate('cutthroat'),1)
const casual=rate('casual')
assert.ok(casual>.64&&casual<.76,'casual bots pass on about 30%: '+casual)
for(let i=0;i<60;i++){
  const s=game('casual')
  aiBuyStartingOffers(s,s.players[1],states)
  assert.ok(owned(s,s.players[1])<=1,'casual bots take at most one starting offer')
}
const s=game('competitive')
assert.equal(aiBuyStartingOffers(s,s.players[1],states),3)
assert.equal(owned(s,s.players[1]),3)
console.log('Casual rivals leave room for new players')
