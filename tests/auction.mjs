import assert from 'node:assert/strict'
import {createGameState,DEFAULT_OPTIONS} from '../js/engine/state.js'
import {PROPERTIES} from '../js/data/properties.js'
import {BID_STEP,getMaxBidRange,getOpeningPrice,raiseByBot,resolveMaxBid} from '../js/engine/auction.js'
const seats=[{name:'You',careerId:'senator'},{careerId:'tech_mogul',isAI:true,personalityId:'random'},{careerId:'military_leader',isAI:true,personalityId:'random'}]
const s=createGameState(seats,{...DEFAULT_OPTIONS,tabletop:true,homeStart:false})
const you=s.players[0]
let won=0,lost=0
for(const {id,cost} of PROPERTIES){
  const open=getOpeningPrice(id)
  const first=raiseByBot(s,id,open,null)||{price:open,leaderId:null}
  for(const max of [first.price,first.price+BID_STEP,cost,Math.round(cost*1.5),cost*4]){
    const r=resolveMaxBid(s,id,first.price,first.leaderId,you.id,max)
    if(r.leaderId===you.id){
      won++
      assert.ok(r.price<=max,'never pays over the top bid')
      assert.equal(raiseByBot(s,id,r.price,you.id),null,'no bot would go higher')
      assert.ok(r.price===first.price+BID_STEP||raiseByBot(s,id,r.price-2*BID_STEP,you.id),'a rival pushed the price this high')
    }else lost++
  }
  const range=getMaxBidRange(you,id,first.price,cost)
  assert.ok(range.min===first.price+BID_STEP&&range.max<=you.cash&&range.value>=range.min&&range.value<=range.max)
  assert.equal((range.max-range.min)%BID_STEP,0)
}
assert.ok(won&&lost)
// A bid below the next raise is the same as letting it go
const id=PROPERTIES[0].id
assert.notEqual(resolveMaxBid(s,id,50,s.players[1].id,you.id,50).leaderId,you.id)
console.log('Top bids win at the lowest winning price')
