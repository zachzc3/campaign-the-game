import {votes} from '../data/table.js'
import {STATES} from '../data/states.js'
import {getStateProperties} from '../data/properties.js'
import {random} from '../random.js'
import {getStandings, addLog, getStateControl, holdElection} from './state.js'

export const formats={
 classic:['Road to 270','Use your custom settings.'],
 express:['Election Express','15 rounds, three starting endorsements, nationwide travel.'],
 underdog:['Underdog','Human candidates start with half their normal funds.'],
 money:['Billionaire','Every campaign starts with $5 billion.'],
 swing:['Swing State Showdown','Each candidate starts with four safe states. National access from day one.'],
 scandal:['Scandal Season','An ethics investigation every four rounds instead of eight.'],
 grassroots:['Grassroots','No big donors, paid travel, upgrades or campaign buildings.'],
 king:['Kingmaker','Four candidates, three extra trade permits each.'],
 sudden:['Sudden Death','Every eight rounds the trailing campaign drops out. Last candidate wins.'],
 marathon:['Election Marathon','Three races with the same candidates. Most wins takes the series, then total votes.'],
 cup:['Tournament','Three 15-round heats. Rank by wins, then cumulative votes. Share the board with your room.']
}
export const eras={
 1960:['Television arrives','Studio lights','Radio rebuttal','First televised showdown'],
 1980:['Cost of living','Factory closures','Gas prices','Inflation address'],
 1992:['Three-way race','Independent surge','Budget hearings','Town hall challenge'],
 2000:['Recount season','Ballot design','Court challenge','Recount volunteers'],
 2008:['Financial crisis','Bank rescue','Mortgage relief','Recovery summit'],
 2016:['Outsider surge','Viral rally','Factory tour','Insurgent challenge'],
 2020:['Virtual campaign','Remote convention','Postal ballot drive','Digital town hall'],
 2024:['A divided electorate','Small donors','Coalition summit','Late endorsement'],
 2028:['Future election','Synthetic media','Grid modernization','Automation summit']
}
export const staff={
 manager:['Campaign manager',18,'One additional HQ action every fifth round'],
 finance:['Finance director',12,'20% more from HQ fundraisers'],
 press:['Press secretary',12,'Halve investigation penalties'],
 coach:['Debate coach',10,'Two extra debate points'],
 field:['Field director',12,'20% off campaign buildings'],
 spy:['Opposition researcher',8,'Reveal active secret goals in the staff office'],
 counsel:['Legal counsel',8,'Halve audit fees'],
 poll:['Pollster',6,'Unlock 1,000 simulations and the closest states']
}
export const races=['City Council','Mayor','State Representative','Governor','U.S. Senator','Presidential Primary','President','Re-election']
export function configure(opts){
 const f=opts.format
 if(!opts.advanced)return opts
 if(['express','cup'].includes(f))Object.assign(opts,{electionRound:15,startingPropsPerPlayer:3,openNation:true,speed:'fast'})
 if(f==='swing')opts.openNation=true
 if(f==='king')opts.auctions=true
 if(f==='sudden')opts.electionRound=40
 if(opts.career){
   const i=opts.career.stage
   Object.assign(opts,{targetEV:[45,65,90,120,150,180,270,270][i],electionRound:[6,8,10,12,15,20,35,35][i],openNation:true,speed:'fast',homeStart:true})
 }
 return opts
}
export function begin(s){
 const o=s.options
 if(!o.advanced)return
 s.trends=[]
 s.headlines=[]
 for(const p of s.players){
   p.team=p.isAI&&s.options.format!=="grassroots"?[["coach","counsel","field","press"][p.index]]:[]
   p.transport=0
   p.localVisits={}
   if(o.format==='king')p.tradePermits+=3
   if(o.format==='underdog'&&!p.isAI)p.cash=Math.round(p.cash/2)
   if(o.format==='grassroots')p.cash=750
   if(o.era===1980)p.cash-=150
   if(o.era===2020)p.networking=Math.min(3,p.networking+1)
   if(o.era===1992&&p.index===2)p.approval+=4
   if(o.era===2008)p.cash-=200
   if(o.era===2024)p.approval-=2
   if(o.era===2028)p.cash+=150
   if(o.era===1960)p.approval+=2
   if(o.era===2000)p.tradePermits++
   if(o.format==='money')p.cash=5000
   if(o.career){
     const c=o.career
     if(!p.isAI){
       p.cash+=c.reserve
       p.approval+=c.allies-c.scandals
       p.tradePermits+=Math.min(c.allies,3)
     }else p.grudges.p0=c.rivals[p.name]||0
   }
 }
 if(o.format==='swing'){
   const codes=Object.keys(STATES).filter(k=>STATES[k].propsRequired===1&&!getStateControl(s,k)).sort((a,b)=>STATES[b].ev-STATES[a].ev)
   for(let i=0;i<4;i++)for(const p of i%2?[...s.players].reverse():s.players){
     s.ownership[getStateProperties(codes.shift())[0].id].ownerId=p.id
   }
 }
 s.deck=eras[o.era||2016].slice(1)
 for(let i=2;i>0;i--){const j=Math.floor(random()*(i+1));[s.deck[i],s.deck[j]]=[s.deck[j],s.deck[i]]}
}
export function news(s,line){
 s.headlines.unshift(line)
 s.headlines.length=Math.min(s.headlines.length,20)
 addLog(s,line,'special')
}
export function payroll(s){
 if(!s.options.advanced)return
 for(const p of s.players){
   while(p.team.reduce((a,k)=>a+staff[k][1],0)>p.cash&&p.team.length)news(s,p.name+' releases '+staff[p.team.pop()][0])
   p.cash-=p.team.reduce((a,k)=>a+staff[k][1],0)
   if(p.caseDue===s.round){
     const cleared=random()<p.clearChance
     const loss=p.team.includes('press')?2:4
     p.approval+=cleared?3:-loss
     p.scandals=(p.scandals||0)+Number(!cleared)
     news(s,p.name+(cleared?' cleared by investigators (+3 approval)':' censured by investigators (−'+loss+' approval)'))
     delete p.caseDue
   }
 }
 const rows=getStandings(s)
 s.trends.push(rows.map(({p,ev})=>({id:p.id,approval:p.approval,ev})))
 if(s.options.format==='sudden'&&(s.round-1)%8===0){
   if(s.players.length===2){s.round--;holdElection(s);return}
   const out=rows.at(-1).p
   news(s,out.name+' withdraws from the race')
   s.withdrawn??=[]
   out.finalVotes=rows.at(-1).ev
   s.withdrawn.push(out)
   s.players=s.players.filter(p=>p!==out)
   for(const slot of Object.values(s.ownership))if(slot.ownerId===out.id)Object.assign(slot,{ownerId:null,hasHQ:false,centers:0,mortgaged:false,militaryBase:false})
   s.turnIndex=0
   s.goalNews=s.goalNews?.filter(x=>x.playerId!==out.id)||[]

 }
 if(s.round%5===0){
   const issue=s.deck.shift()
   s.deck.push(issue)
   const leader=getStandings(s)[0].p
   const effect=eras[s.options.era||2016].indexOf(issue)
   if(effect===1)leader.approval-=2
   if(effect===2)for(const p of s.players)p.cash+=75
   if(effect===3)getStandings(s).at(-1).p.approval+=3
   news(s,issue+' • '+['',leader.name+' loses 2 approval','All campaigns receive $75M','Trailing campaign gains 3 approval'][effect])
 }
}
export function forecastRace(s,count=300){
 // A separate stream keeps inspecting polls from changing dice or cards.
 let seed=s.turnCount+17
 const draw=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const rows=getStandings(s).map(({p,ev})=>({p,ev,total:0,wins:0}))
 const open=[]
 for(const [code,st] of Object.entries(STATES)){
   const owner=getStateControl(s,code)
   const remaining=st.ev-(owner&&owner!=='mixed'?votes(s,code):0)
   if(remaining<=0)continue
   const slots=getStateProperties(code).map(x=>s.ownership[x.id].ownerId)
   const weights=rows.map(({p})=>Math.max(1,10+p.approval*.45+Math.min(5,p.cash/500)+slots.filter(id=>id===p.id).length*9))
   const sum=weights.reduce((a,b)=>a+b)
   const [first,second]=[...weights].sort((a,b)=>b-a)
   open.push({code,ev:remaining,weights,sum,gap:(first-second)/sum})
 }
 for(let i=0;i<count;i++){
   const votes=rows.map(r=>r.ev)
   for(const st of open){
     let n=draw()*st.sum,j=0
     while(j<rows.length-1&&(n-=st.weights[j])>0)j++
     votes[j]+=st.ev
   }
   const top=Math.max(...votes),ties=votes.filter(v=>v===top).length
   rows.forEach((r,j)=>{r.total+=votes[j];if(votes[j]===top)r.wins+=1/ties})
 }
 return {count,rows:rows.map(r=>({...r,projected:r.total/count,chance:r.wins/count})),close:open.sort((a,b)=>a.gap-b.gap||b.ev-a.ev).slice(0,5)}
}
