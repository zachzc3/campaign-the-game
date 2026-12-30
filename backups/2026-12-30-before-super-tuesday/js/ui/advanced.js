import {formats,eras,staff,races,forecastRace,news} from '../engine/advanced.js'
import {escapeHtml as e} from './render.js'
import {getStandings,getCurrentPlayer} from '../engine/state.js'
import {GOAL_MAP} from '../data/goals.js'
import {random} from '../random.js'
import {stops} from '../data/trail.js'
import {STATES} from '../data/states.js'
import {BOARD_TILES} from '../data/board.js'
import {PROPERTY_MAP} from '../data/properties.js'

export function setup(o){
 const options=(list,value)=>Object.entries(list).map(([id,[name]])=>`<option value="${id}" ${String(value)===id?'selected':''}>${list===eras?id+' · ':''}${name}</option>`).join('')
 return `<div class="v4setup"><label>Rules<select id="complexity"><option>Classic</option><option ${o.advanced?'selected':''}>Advanced</option></select></label>
 ${o.advanced?`<label>Game mode<select id="format">${options(formats,o.format||'classic')}</select></label><label>Scenario<select id="era">${options(eras,o.era||2016)}</select></label>
 <p>${formats[o.format||'classic'][1]} Each scenario has a three-card event deck. The 2028 scenario uses the 2024 map.</p>`:'<p>Choose Advanced for staff, flights, historical events, live debates and tournaments.</p>'}</div>`
}
export function bar(s){
 const o=s.options
 if(!o.advanced)return ''
 const title=o.career?races[o.career.stage]:formats[o.format||'classic'][0]
 return `<div class="wire4"><strong>LIVE</strong><button id="central">Election Central</button><span><i>${e([s.logs[0]?.message,...s.headlines.slice(0,2),title].filter(Boolean).join("   •   "))}</i></span><button id="office">Staff & travel</button></div>`
}
export function polls(s,show){
 const p=getCurrentPlayer(s)
 const detail=p.team?.includes('poll')
 const {count,rows,close}=forecastRace(s,detail?1000:300)
 const points=s.trends||[]
 show({title:'Election Central · Polling desk',wide:true,body:`
 <div class="polls"><div>Candidate</div><div>EV</div><div>Est. EV</div><div>Lead</div>
 ${rows.map(r=>`<b style="border-left:5px solid ${r.p.color};padding-left:7px">${e(r.p.name)}</b><b>${r.ev}</b><b>${r.projected.toFixed(1)}</b><b>${(100*r.chance).toFixed(1)}%</b>
 <small>$${r.p.cash}M · Approval ${r.p.approval} · Last 5 rounds ${points.slice(-5).map(a=>a.find(x=>x.id===r.p.id)?.approval).join(' → ')||'—'} · Needs ${Math.max(0,s.targetEV-r.ev)} EV</small>`).join('')}</div>
 <p>Share of leads across ${count} simulations, splitting ties. The model holds won states fixed and distributes outstanding votes using approval, cash and offices held. It does not simulate future trades or the round limit.</p>
 <p>${detail?'Closest races · '+close.map(c=>c.code+' ('+c.ev+')').join(' · '):'Hire a pollster for the closest races and 1,000 simulations.'}</p>
 <h3>On the wire</h3>${s.logs.slice(0,10).map(x=>`<p>R${x.round} · ${e(x.message)}</p>`).join('')}`})
}
export function office(s,show,refresh){
 const p=getCurrentPlayer(s)
 const choices=[]
 const update=fn=>()=>{fn();refresh();office(s,show,refresh)}
 const grass=s.options.format==='grassroots'
 const positions=Object.entries(staff).map(([id,[title,salary,desc]])=>{
   const hired=p.team.includes(id)
   choices.push({label:(hired?'Release ':'Hire ')+title,disabled:!hired&&(p.team.length>=3||p.cash<salary),onClick:update(()=>{p.team=hired?p.team.filter(k=>k!==id):[...p.team,id]})})
   return `<article class="${hired?'hired':''}"><b>${title}</b> · $${salary}M/round<br>${desc}</article>`
 }).join('')
 const planes=['Campaign bus','Charter jet','Private jet','Presidential jet']
 const price=[90,175,300][p.transport]
 if(price&&!grass)choices.unshift({label:planes[p.transport+1]+' · $'+price+'M',cls:'btn-primary',disabled:p.cash<price,onClick:update(()=>{p.cash-=price;p.transport++})})
 show({title:e(p.name)+' · $'+p.cash+'M',wide:true,body:`<h3>✈ ${planes[p.transport]}</h3><p>${grass?'Grassroots campaigns travel by bus.':'Charter for free ±1 movement, private for ±2. The presidential jet adds one direct flight every five rounds after your home lap.'}</p>
 <h3>Team · ${p.team.length}/3 · $${p.team.reduce((v,id)=>v+staff[id][1],0)}M each round</h3>
 <div class="team4">${positions}</div>
 ${p.team.includes('spy')?s.players.filter(x=>x!==p).map(x=>`<p>${e(x.name)} · ${e(GOAL_MAP[x.goal?.id]?.name||'No active goal')}</p>`).join(''):''}`,buttons:choices})
}
export function localEvent(s,p,show,done){
 const code=PROPERTY_MAP[BOARD_TILES[p.position]?.propertyId]?.state
 if(!s.options.advanced||!code||s.phase==='ended'||p.eventTurn===s.turnCount)return done()
 p.eventTurn=s.turnCount
 const index=(p.localVisits[code]||0)%2
 p.localVisits[code]=(p.localVisits[code]||0)+1
 const title=stops[code][index]
 const choice=(label,cash,approval)=>({label,disabled:p.cash+cash<0,onClick:()=>{
   p.cash+=cash;p.approval+=approval
   news(s,p.name+' • '+title+' • '+label);done()
 }})
 const grass=s.options.format==='grassroots'
 const cost=15+5*(STATES[code].ev%5)
 show({title:STATES[code].name+' · Local event',dismissible:false,body:`<div class="dispatch">${title}</div><p>${e(p.name)} has $${p.cash}M. Choose how to spend this stop.</p>`,
 buttons:[choice('Community outreach · −$'+cost+'M, +2 approval',-cost,2),
 choice(index&&!grass?'Donor dinner · +$75M, −2 approval':'Pass the hat · +$25M',index&&!grass?75:25,index&&!grass?-2:0),{label:'Keep moving',onClick:done}]})
}
export function investigation(s,p,show,done){
 const cadence=s.options.format==='scandal'?4:8
 if(!s.options.advanced||s.round%cadence||p.review===s.round||p.caseDue)return done()
 p.review=s.round
 const cases=[['Cooperate',0,0,.7],['Return donation',100,1,.9],['Hire a lawyer',75,0,.85],['Public denial',0,2,.4],['Bury the story',0,3,.2]]
 function choose([label,cost,approval,chance]){
   p.cash-=cost;p.approval+=approval;p.caseDue=s.round+2;p.clearChance=chance
   news(s,p.name+' faces an ethics inquiry • '+label)
   done()
 }
 if(p.isAI)return choose(cases[p.cash>=100?1:0])
 show({title:'Investigation · '+e(p.name),body:'<p>Auditors question a contribution. A finding in two rounds means +3 approval if cleared, −4 if censured. Percentages show the chance of clearance.</p>',dismissible:false,
 buttons:cases.map(c=>({label:c[0]+' · $'+c[1]+'M · +'+c[2]+' approval · '+Math.round(c[3]*100)+'%',disabled:p.cash<c[1],onClick:()=>choose(c)}))})
}
export function debate(s,show,done){
 const {topic,number}=s.pendingDebate
 const responses=[]
 const options=['Attack · risk backlash','Inspire · gain approval','Policy · spend $40M','Joke · risk a gaffe','Play safe']
 const ask=i=>{
   const p=s.players[i]
   if(!p){
     s.pendingDebate=null
     responses.sort((a,b)=>b.score-a.score||a.p.approval-b.p.approval)
     const winner=responses[0].p
     winner.approval+=5
     winner.stats.debatesWon=(winner.stats.debatesWon||0)+1
     news(s,winner.name+' wins the '+topic+' debate (+5 approval)')
     if(s.players.every(x=>x.isAI))return done()
     return show({title:'Debate results · '+topic,dismissible:false,body:`<h2>${e(winner.name)} wins +5 approval</h2>${responses.map(x=>`<p>${e(x.p.name)} · ${options[x.k].split(' ·')[0]} · ${x.score} points · Approval now ${x.p.approval}</p>`).join('')}`,buttons:[{label:'Continue',onClick:done}]})
   }
   let timer,locked=false
   function pick(k){
     if(locked)return
     locked=true
     clearInterval(timer)
     const ok=random()<.6
     if(k===0)(ok?s.players[(i+1)%s.players.length]:p).approval-=2
     if(k===1&&ok)p.approval+=2
     if(k===2)p.cash-=40
     if(k===3)p.approval+=ok?3:-2
     const score=[ok?8:1,ok?7:3,6,ok?9:0,4][k]+Math.floor(random()*3)+(p.team.includes('coach')?2:0)
     responses.push({p,k,score})
     ask(i+1)
   }
   if(p.isAI)return pick(p.cash>=40?Math.floor(random()*5):4)
   show({title:'Debate '+number+' · '+e(p.name),dismissible:false,body:`<h3>How would you address ${e(topic)}?</h3><p>Aggressive answers can backfire. An attack targets the next candidate. A coach adds two points. After <b id="clock4">30</b> seconds, you play safe.</p>`,
    buttons:options.map((label,k)=>({label,disabled:k===2&&p.cash<40,onClick:()=>pick(k)})),
    onMount:el=>{
      const start=Date.now()
      timer=setInterval(()=>{
        if(!el.isConnected)return clearInterval(timer)
        const left=30-Math.floor((Date.now()-start)/1000)
        el.querySelector('#clock4').textContent=left
        if(left<=0)el.querySelectorAll('[data-modal-btn]')[4].click()
      },1000)
    }})
 }
 ask(0)
}

export function flight(s,p,index,done){
 const code=PROPERTY_MAP[BOARD_TILES[index].propertyId].state
 const locate=k=>[...document.querySelectorAll('#app .us-state-path[data-state="'+k+'"]')].map(x=>x.getBoundingClientRect()).find(x=>x.width)
 const to=locate(code),from=locate(PROPERTY_MAP[BOARD_TILES[p.position].propertyId]?.state||p.homeState)
 if(!to||s.options.speed==='instant'||matchMedia('(prefers-reduced-motion: reduce)').matches)return done()
 const plane=document.createElement('div')
 plane.className='jet4'
 plane.textContent='✈'
 document.body.append(plane)
 const x=from?from.left+from.width/2:0,y=from?from.top+from.height/2:to.top
 const endX=to.left+to.width/2,endY=to.top+to.height/2
 const angle=Math.atan2(endY-y,endX-x)
 const point=(left,top,scale)=>({transform:`translate(${left}px,${top}px) rotate(${angle}rad) scale(${scale})`})
 const anim=plane.animate([point(x,y,1),point((x+endX)/2,(y+endY)/2-70,1.5),point(endX,endY,.7)],{duration:780,easing:'ease-in-out'})
 anim.onfinish=()=>{plane.remove();done()}
}
