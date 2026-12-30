import {races,formats} from './engine/advanced.js'
import {STATE_PATHS} from './data/uspaths.js'
import {escapeHtml as e} from './ui/render.js'
import {getStandings} from './engine/state.js'
import {portrait} from './edition.js'
function read(key,fallback){
 try{return JSON.parse(localStorage.getItem('campaign4.'+key))??fallback}catch{return fallback}
}
function save(key,value){
 try{localStorage.setItem('campaign4.'+key,JSON.stringify(value));return true}catch{return false}
}
export const career=()=>read('career',{stage:0,allies:0,scandals:0,reserve:0,rivals:{},history:[]})
export const archive=()=>read('archive',[])
export function ladder(c){
 return `<div class="ladder">${races.map((x,i)=>`<span class="${i===c.stage?'today':''}">${i<c.stage?'✓':i+1} ${x}</span>`).join('')}</div>
 <p>$${c.reserve}M carried forward · ${c.allies} allies · ${c.scandals} scandals</p>
 <p>Each race uses the national board as a support meter. Win to advance or retry a loss. Allies raise approval and trade permits. Scandals lower starting approval. Rivals remember previous fights.</p>
 ${c.history.slice(-4).map(x=>`<small>${e(x)}</small><br>`).join('')}`
}
export function finish(s){
 if(s.phase!=='ended'||s.summary)return
 const standings=getStandings(s)
 const o=s.options
 const rows=standings.map(({p,ev,statesWon})=>({name:p.name,ev,color:p.color,id:p.id,codes:statesWon,ai:p.isAI,persona:p.brand?.face||p.personalityId}))
 const first=rows[0],second=rows[1]
 const human=standings.find(x=>!x.p.isAI)||s.withdrawn?.filter(p=>!p.isAI).map(p=>({p,ev:p.finalVotes,statesWon:[]}))[0]
 const old=archive()
 const title=o.career?races[o.career.stage]:o.advanced?formats[o.format||'classic'][0]:o.mode==='blitz'?'Blitz':'Classic'
 const entry={id:s.started||Date.now(),title,year:o.era||o.year||2016,rows,margin:first.ev-second.ev,round:s.round,badges:[],won:human?.p.id===first.id}
 if(human){
   const {p,ev,statesWon}=human
   const won=entry.won
   const badges=entry.badges
   const add=(test,name)=>{if(test)badges.push(name)}
   add(won&&(!o.career||o.career.stage>=6),'President')
   add(statesWon.some(k=>['CA','WA','OR'].includes(k))&&statesWon.some(k=>['NY','ME','FL','NJ','NC','VA','GA','SC','MA','MD','CT','RI','NH','DE'].includes(k)),'Sea to Shining Sea')
   add(ev>=400,'Landslide')
   add(won&&ev===270,'Just Enough')
   add(p.peakCash>=5000,'Money Talks')
   entry.comeback=Math.max(0,...s.evHistory.map(h=>Math.max(...Object.values(h.values))-(h.values[p.id]||0)))
   add(won&&entry.comeback>=100,'Dark Horse')
   add(s.debatesHeld>0&&p.stats.debatesWon===s.debatesHeld,'Clean Sweep')
   add(p.stats.leaksSurvived>=10,'Scandal Proof')
   add(p.stats.tradesCompleted>=10,'Master Negotiator')
   add(won&&o.aiDifficulty==='cutthroat'&&rows.filter(r=>r.ai).length===3,'Against All Odds')
   add(won&&(o.career?.stage===7||(!o.career&&old[0]?.won&&old[0]?.player===p.name)),'Two Terms')
   add(ev===538,'Unanimous')
   entry.player=p.name
   entry.peak=p.peakCash||p.cash
   entry.raised=p.raised||0
 }
 if(o.career){
   const c=structuredClone(o.career)
   const candidate=s.players.find(p=>!p.isAI)
   c.history.push(title+' · '+(entry.won?'Won':'Lost')+' · '+human.ev+' votes')
   c.reserve=Math.min(500,Math.floor(candidate.cash*.2))
   c.scandals+=candidate.scandals||0
   c.allies+=Number(entry.won)+Number(candidate.fulfilled||false)
   for(const p of s.players.filter(p=>p.isAI))c.rivals[p.name]=p.grudges[candidate.id]||0
   if(entry.won)c.stage++
   entry.next=c
   if(!save('career',c))entry.warning='Unable to save career on this device.'
 }
 if(o.series){
   const series=structuredClone(o.series)
   series.played++
   for(const row of rows){
     const item=series.table[row.id]??={name:row.name,wins:0,votes:0}
     item.wins+=Number(row===first);item.votes+=row.ev
   }
   entry.series=series
   if(series.played===3)save('cup',series)
 }
 s.summary=entry
 if(!save('archive',[entry,...old.filter(x=>x.id!==entry.id)].slice(0,80)))entry.warning='Unable to save this result on this device.'
}
export function observe(s){
 for(const p of s.players){
   p.peakCash=Math.max(p.peakCash||0,p.cash)
   p.raised=(p.raised||0)+Math.max(0,p.cash-(p.lastCash??p.cash))
   p.lastCash=p.cash
 }
}
export function table(series){
 return series?`<h3>Series · ${series.played} of 3</h3>${Object.values(series.table).sort((a,b)=>b.wins-a.wins||b.votes-a.votes).map((r,i)=>`<p>${i+1}. ${e(r.name)} · ${r.wins} wins · ${r.votes} votes</p>`).join('')}`:''
}
export function board(entry){
 const {rows}=entry
 return `<svg viewBox="0 0 976 595" role="img" aria-label="Final electoral map">${Object.entries(STATE_PATHS).map(([k,d])=>`<path fill="${rows.find(r=>r.codes.includes(k))?.color||'#ddd3bf'}" stroke="white" d="${d}"/>`).join('')}</svg>`
}
export function download(entry){
 const score=entry.rows.map((r,i)=>`<text fill="white" x="72" y="${785+i*46}" font-size="30">${e(r.name)} · ${r.ev} EV</text><circle cx="44" cy="${775+i*46}" r="12" fill="${r.color}"/>`).join('')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="990"><rect width="1080" height="990" fill="#10203a"/><text x="54" y="60" font-size="38" fill="#ffd98b">Campaign · ${e(entry.title)} · ${entry.year}</text><g transform="translate(52 100)">${board(entry).replace(/^<svg[^>]*>/,'').replace('</svg>','')}</g>${score}</svg>`
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
 link.download='Election-'+entry.id+'.svg'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
export function library(show,records){
 const list=archive(),badges=[...new Set([...records.flatMap(x=>x.badges),...list.flatMap(x=>x.badges)])]
 let streak=0,max=0
 for(const x of list){streak=x.won?streak+1:0;max=Math.max(max,streak)}
 const ranking=new Map()
 for(const x of list)for(const [i,row] of x.rows.entries()){
   const item=ranking.get(row.name)||{name:row.name,wins:0,votes:0}
   item.wins+=Number(!i)
   item.votes+=row.ev
   ranking.set(row.name,item)
 }
 const leaders=[...ranking.values()].sort((a,b)=>b.wins-a.wins||b.votes-a.votes).slice(0,10)
 const wins=records.filter(x=>x.won).length
 const careers=records.map(r=>r.career)
 const favorite=careers.sort((x,y)=>records.filter(r=>r.career===y).length-records.filter(r=>r.career===x).length)[0]
 show({title:'Presidential Library',wide:true,body:`<p>On this device · ${wins} wins · ${records.length-wins} losses · ${favorite?'Favorite career · '+e(favorite):'Complete a campaign to start your record.'}</p>
 ${list.length?`<p>Best streak ${max} · Largest win ${Math.max(0,...list.filter(x=>x.won).map(x=>x.margin))} EV · Closest finish ${Math.min(...list.map(x=>x.margin))} EV · Best comeback ${Math.max(0,...list.filter(x=>x.won).map(x=>x.comeback||0))} EV · Most cash raised $ ${Math.max(...list.map(x=>x.raised||0))}M</p>`:''}
 <div class="ladder">${badges.map(b=>`<span>★ ${e(b)}</span>`).join('')}</div>${table(read('cup',null))}
 ${list.length?`<details><summary>Local leaderboard · Last ${list.length} elections</summary>${leaders.map((x,i)=>`<p>${i+1}. ${e(x.name)} · ${x.wins} wins · ${x.votes} votes</p>`).join('')}</details>`:''}
 <div class="shelf">${list.map((x,i)=>`<article><b>${e(x.title)} · ${x.year}</b><h3>${e(x.rows[0].name)} · ${x.rows[0].ev} EV</h3>${i<4?portrait(x.rows[0],{id:x.rows[0].persona||'builder'}):''}${i<8?board(x):''}<button class="btn" data-download="${i}">Download map ↓</button></article>`).join('')}</div>`,
 onMount:el=>el.querySelectorAll('[data-download]').forEach(b=>b.onclick=()=>download(list[b.dataset.download]))})
}
