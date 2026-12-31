import {faces,ladder,stopState,wrap,costOfFlight,SIDE} from '../data/table.js'
import {BOARD_TILES} from '../data/board.js'
import {PROPERTY_MAP,PROPERTIES} from '../data/properties.js'
import {STATES} from '../data/states.js'
import {random} from '../random.js'
import {addLog,recordEvSnapshot,checkVictory,ownsFullSet} from './state.js'
import {usePower} from './campaign.js'
import {tileAfter} from './routes.js'

const stories=[
 ['Small donors rally',60,0],['Town hall goes viral',0,3],
 ['Weather grounds the tour',-30,0],['Volunteer surge',40,1],
 ['Interview sparks criticism',0,-2],['Emergency advertising bill',-45,0],
 ['Local paper endorses the campaign',0,2],['Grassroots fundraiser',50,0]
]
export function bulletin(s,p){
 if(!s.bulletins?.length)s.bulletins=stories.map((_,i)=>i)
 const index=s.bulletins.splice(Math.floor(random()*s.bulletins.length),1)[0]
 const [title,cash,rating]=stories[index]
 const blocked=(cash<0||rating<0)&&p.shields
 if(blocked)p.shields--
 else {p.cash=Math.max(0,p.cash+cash);p.approval+=rating}
 const text=blocked?'Protection used.':(cash?(cash>0?'+':'−')+'$'+Math.abs(cash)+'M ':'')+(rating?(rating>0?'+':'')+rating+' approval':'')
 addLog(s,p.name+' • '+title+' • '+text,'special')
 return {kind:'info',title:'Breaking News · '+title,text}
}
export function campaignDie(s,p){
 if(!s.options.tabletop||s.options.gold===false)return
 const pool=s.options.compact?faces.filter(face=>face!=='Charter'):faces
 const face=pool[Math.floor(random()*pool.length)]
 s.goldFace=face
 let detail=''
 if(face==='Fundraiser'){p.cash+=50;detail='+$50M'}
 if(face==='Momentum'){p.approval+=2;detail='+2 approval'}
 if(face==='Charter'){detail='Adjust movement by up to 3'}
 if(face==='Protection'){p.shields=(p.shields||0)+1;detail='Block a harmful card or fee'}
 if(face==='News'){const card=bulletin(s,p);detail=card.title+' · '+card.text}
 if(face==='Power'){p.powerReady=s.round;usePower(s,p);detail=p.careerName+' ability activated'}
 s.goldText=face+' • '+detail
 addLog(s,p.name+' • '+s.goldText,'special')
}
export function upgrades(s,p){
 return PROPERTIES.flatMap(prop=>{
   const slot=s.ownership[prop.id]
   if(slot.ownerId!==p.id||slot.mortgaged)return []
   const steps=ladder(prop.state),level=slot.influence||0
   if(level+1>=steps.length)return []
   const cost=Math.round(prop.cost*.55*(ownsFullSet(s,p.id,prop.setId)?.8:1))
   return [{prop,from:steps[level],to:steps[level+1],cost}]
 }).sort((a,b)=>(b.to-b.from)/b.cost-(a.to-a.from)/a.cost)
}
export function invest(s,p,id){
 if(s.phase!=='rolling'||p.invested===s.turnCount)return false
 const item=upgrades(s,p).find(x=>x.prop.id===id)
 if(!item||p.cash<item.cost)return false
 const slot=s.ownership[id]
 slot.influence=(slot.influence||0)+1
 p.cash-=item.cost
 p.invested=s.turnCount
 addLog(s,p.name+' expands influence in '+STATES[item.prop.state].name+' • +'+(item.to-item.from)+' EV for $'+item.cost+'M','state_win')
 recordEvSnapshot(s)
 checkVictory(s)
 return true
}
export function tableLanding(s,p,tile){
 if(tile.type==='news')return bulletin(s,p)
 if(tile.type==='airport')return {kind:'airport',title:tile.fullName}
 if(tile.corner==='audit'){
   if(p.isAI){p.approval+=3;addLog(s,p.name+' wins convention support (+3 approval)')}
   return {kind:'convention'}
 }
 if(tile.corner==='jail'){
   if(p.shields){p.shields--;addLog(s,'🛡️ Protection clears '+p.name+' of an investigation.','special');return {kind:'info',title:'Congressional Investigation',text:'Protection clears your case.'}}
   if(p.isAI){if(p.cash>=50)p.cash-=50;else p.approval-=2}
   return {kind:'hearing'}
 }
 if(tile.type==='leak'&&p.shields){p.shields--;addLog(s,'🛡️ Protection keeps a scandal about '+p.name+' out of the press.','special');return {kind:'info',title:'Scandal blocked',text:'Protection kept this story out of the press.'}}
}
export function airfields(p){
 return BOARD_TILES.flatMap((t,i)=>t.type==='airport'&&i!==p.position?[{index:i,name:t.label,cost:costOfFlight(p)}]:[])
}
export function targetValue(s,p,i){
 const tile=BOARD_TILES[i]
 if(tile.type!=='property')return tile.corner==='donor'?s.donorBallPot/20:1
 const slot=s.ownership[tile.propertyId]
 if(slot.ownerId)return slot.ownerId===p.id?0:-5
 return stopState(PROPERTY_MAP[tile.propertyId]).ev
}
export const SIDE_NAMES=['Northeast','South','Midwest','West']
// The region a route enters after a corner
export function sideAfter(corner,dir,offset=0){
 return Math.floor(wrap(corner+offset+dir)/SIDE)
}
export function openOnSide(s,side){
 return BOARD_TILES.slice(side*SIDE,side*SIDE+SIDE).filter(t=>t.type==='property'&&!s.ownership[t.propertyId].ownerId).length
}
// Bots pick a route at corners like a person would: toward open states they can use
function pickRoute(s,p,n){
 const d=p.direction||1
 const distance=wrap(-p.position*d)%SIDE
 if(distance>=n)return
 const corner=wrap(p.position+distance*d),left=n-distance
 const options=[[d,0],[-d,0],[d,SIDE*d]]
 const score=([dir,offset])=>{
   const dest=wrap(corner+offset+dir*left)
   return targetValue(s,p,dest)+openOnSide(s,sideAfter(corner,dir,offset))*1.5+(dir===d&&!offset?2:0)
 }
 const [dir,offset]=options.sort((a,b)=>score(b)-score(a))[0]
 if(dir!==d||offset)p.turnAt={corner,dir,offset}
}
export function botMove(s,p,n){
 if(s.options.compact)return n
 if(s.goldFace==='Charter'){
   const choices=Array.from({length:7},(_,i)=>n+i-3).filter(i=>i>0)
   const value=i=>targetValue(s,p,tileAfter(p,i))
   n=choices.sort((a,b)=>value(b)-value(a))[0]
 }
 pickRoute(s,p,n)
 return n
}
