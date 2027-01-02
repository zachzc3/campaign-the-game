import {allocations} from './data/trail.js'
import {finish,observe} from './library.js'
import { STATES } from './data/states.js'
import { STATE_PATHS } from './data/uspaths.js'
import { REGION_OF } from './data/regions.js'
import { getStandings } from './engine/state.js'

const base = Object.fromEntries(Object.entries(STATES).map(([k,s])=>[k,s.ev]))
// Census reapportionment relative to the 2016 board.
const shifts = {
  2008:{AZ:-1,FL:-2,GA:-1,IL:1,IA:1,LA:1,MA:1,MI:1,MO:1,NV:-1,NJ:1,NY:2,OH:2,PA:1,SC:-1,TX:-4,UT:-1,WA:-1},
  2016:{},
  2024:{CA:-1,CO:1,FL:1,IL:-1,MI:-1,MT:1,NY:-1,NC:1,OH:-1,OR:1,PA:-1,TX:2,WV:-1}
}
export function edition(year=2016){
  for(const [k,s] of Object.entries(STATES)) s.ev=allocations[year]?.[k]??(base[k]+(shifts[year]?.[k]||0))
}
export function cover(saved){
  return `<main class="cover"><section>
    <div class="seal">★</div><small>THE RACE TO 270</small>
    <h1>Campaign<span>The Game</span></h1>
    <p>Win endorsements. Flip states. Take the White House.</p>
    ${saved?'<button id="resume">Continue campaign →</button>':''}
    <button id="quick">Quick Play →<em>One rival · 30 rounds · ~15–25 min</em></button>
    <button id="custom">New Campaign<em>Full board · Custom rules · 45+ min est.</em></button>
    <div class="play-pair"><button id="online">Multiplayer<em>Online beta</em></button><button id="daily">Daily Challenge<em>New at 00:00 UTC</em></button></div>
    <button id="learn">Learn to Play →</button>
    <footer><button id="career">Road to the White House</button> · <button id="records">Presidential Library</button></footer><div id="settings4"><button id="music4">♫ Music</button><button id="theme4">Change theme</button><button id="style4">Candidate studio</button></div>
    </section><aside><div class="returns"><small>Election night preview</small>
    <div class="counts"><strong></strong><span>270 TO WIN</span><strong></strong></div>
    <div class="balance"></div></div><svg aria-hidden="true" viewBox="0 0 976 595">${Object.entries(STATE_PATHS).map(([k,d],i)=>`<path d="${d}" data-code="${k}"/>`).join('')}</svg>
    <small>50 STATES &amp; D.C. &nbsp; ★ &nbsp; 538 ELECTORAL VOTES</small></aside></main>`
}
// The preview runs independently of the seeded campaign random stream.
export function preview(root){
  const paths = [...root.querySelectorAll('path[data-code]')]
  const [left,right] = root.querySelectorAll('.counts strong')
  const bar = root.querySelector('.balance')
  const sides = paths.map((_,i)=>i%2)
  let step = 0
  function update(){
    if(!root.isConnected) return
    let votes = 0
    paths.forEach((path,i)=>{
      path.style.fill = sides[i] ? '#ce514e' : '#467cd2'
      if(!sides[i]) votes += base[path.dataset.code]
    })
    left.textContent = votes
    right.textContent = 538-votes
    bar.style.setProperty('--blue',votes/538*100+'%')
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const index = step++ * 19 % paths.length
    sides[index] ^= 1
    setTimeout(update,2400)
  }
  update()
}
// Training teaches Quick Play, and its last step starts a Quick Play game.
export const lessons=[
 ['On the trail','Roll two white dice and the blue die, then move clockwise by the total. The gold die adds a bonus or news.','Roll 7 →'],
 ['Win a stop','You land on Maryland + Delaware + Washington D.C. One endorsement costs $190M and wins all three, worth 16 electoral votes. If you pass, it can go to auction.','Buy for $190M →'],
 ['Shared stops','One purchase wins every state on the stop. Maine, New Hampshire and Vermont add 11 votes together, so you now have 18.','Visit a rival stop →'],
 ['Pay a charge','Landing on a rival’s stop costs cash. A Protest can cancel the charge. Own every stop of one color to build centers and raise your charges. From round 4 you can also contest a rival’s stop to take it.','Reach a debate →'],
 ['Face the voters','Every 10 rounds, bid campaign cash in a debate. The top bid gains approval, which can lower prices and help in contests. First to 270 electoral votes wins. If nobody gets there, the most votes after round 30 wins.','Start Quick Play →']
]
export function records(){
  try{return JSON.parse(localStorage.getItem('race.records')||'[]')}catch{return []}
}
export function track(s){
  observe(s)
  const rows=getStandings(s)
  const history=s.calls??=[]
  const previous=s.lastCalls??={}
  for(const {p,statesWon} of rows){
    for(const code of statesWon) if(previous[code]!==p.id){
      history.push({round:s.round,code,id:p.id})
      previous[code]=p.id
    }
    if(!p.pledge||p.fulfilled)continue
    const done=p.pledge==='Grassroots'?statesWon.length>=10&&!p.builtHQ:p.pledge==='Heartland'?statesWon.filter(c=>REGION_OF[c]==='midwest').length>=5:new Set(statesWon.map(c=>REGION_OF[c])).size===4
    if(done && s.phase!=='ended'){p.fulfilled=true;p.cash+=150;s.logs.unshift({id:"promise-"+p.id,round:s.round,message:p.name+" kept the "+p.pledge+" promise and earned $150M.",category:"money"})}
  }
  for(const k of Object.keys(previous)) if(!rows.some(r=>r.statesWon.includes(k)))delete previous[k]
  if(s.phase!=='ended'||s.recorded)return
  finish(s)
  s.recorded=true
  const human=rows.find(r=>!r.p.isAI)||s.withdrawn?.filter(p=>!p.isAI).map(p=>({p,statesWon:[]}))[0]
  if(!human)return
  const won=human.p.id===s.winnerId
  const margin=rows[0].ev-rows[1].ev
  const badges=[won&&(!s.options.career||s.options.career.stage>=6)&&'President-elect',won&&margin>=100&&'Landslide',human.statesWon.length>=15&&'Coalition builder',human.p.fulfilled&&'Promise kept'].filter(Boolean)
  const entry={won,margin,badges,career:human.p.careerName,mode:s.options.mode,minutes:Math.round((Date.now()-s.started)/60000)}
  try{localStorage.setItem('race.records',JSON.stringify([entry,...records()].slice(0,100)))}catch{}
}
