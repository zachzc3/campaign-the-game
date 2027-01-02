import {stopState} from '../data/table.js'
import {BOARD_TILES} from '../data/board.js'
import {PROPERTY_MAP,PROPERTY_SETS} from '../data/properties.js'
import {STATES} from '../data/states.js'
import {faces,ladder,votes,costOfFlight,wrap,SIDE} from '../data/table.js'
import {getLandmark} from '../data/landmarks.js'
import {getCurrentPlayer,formatMoney,addLog} from '../engine/state.js'
import {upgrades,invest,airfields,sideAfter,openOnSide,SIDE_NAMES} from '../engine/table.js'
import {renderUSMapSVG} from './usmap.js'
import {piece} from './studio.js'
import {escapeHtml as e} from './render.js'

const decks={news:['✷','Breaking News','National headlines can change funds or public approval.'],october:['◆','October Surprise','Choose whether to risk a gamble or play it safe.'],leak:['⚠','Scandal','Protest a leak or face the consequences. Protection blocks a scandal automatically.'],special:['★','Political Influence','Collect a power card or resolve an immediate political event.']}
const corners={donor:['✦','Donor Gala'],fec:['♜','Campaign HQ'],jail:['⚖','Investigation'],audit:['♛','Convention']}
// Names short enough to fit one board space without breaking mid-word
const short={news:'News',special:'Power'}
const icons=['$','↗','✈','⬟','✷','★']
export function gold(s,rolling){
 if(!s.options.tabletop||s.options.gold===false)return ''
 return `<div class="die gold5 ${rolling?'rolling':''}" title="${e(s.goldText||'Campaign Die')}">${icons[faces.indexOf(s.goldFace)]||'★'}</div>`
}
export function hand(p){
 return [['🛡','Shield',p.shields],['📢','Protest',p.protestCards],['🪪','Pardon',p.pardonCards],['✊','Inspire',p.inspireCards]].filter(x=>x[2]).map(([icon,k,n])=>`<small title="${k} ×${n}">${icon}<span> ${k}</span> ×${n}</small>`).join('')||'<small>No cards held</small>'
}
export function tableBoard(s,dice,actions){
 const p=getCurrentPlayer(s)
 const ring=BOARD_TILES.map((tile,i)=>{
   const side=Math.floor(i/SIDE),n=i%SIDE
   const x=[1+n,SIDE+1,SIDE+1-n,1][side],y=[1,1+n,SIDE+1,SIDE+1-n][side]
   const prop=PROPERTY_MAP[tile.propertyId]
   const slot=s.ownership[tile.propertyId]
   const owner=s.players.find(a=>a.id===slot?.ownerId)
   const set=prop&&PROPERTY_SETS[prop.setId]
   const [icon,name]=corners[tile.corner]||decks[tile.type]||['✈',tile.label]
   const pawns=s.players.filter(a=>a.position===i)
   return `<button type="button" class="tile square5 ${tile.type} ${tile.corner||''} ${i===p.position?'active-pos':''}" style="grid-area:${y}/${x};--stripe:${set?.color||'#c49e53'};--paper:${owner?.colorLight||'#fff7df'};--ink:${owner?.color||'#1a2940'}" data-office="${prop?.state||''}" data-tile-index="${i}" ${set?`data-tile-set="${set.id}"`:''} title="${e(tile.fullName)}${set?' · '+set.name+' · '+formatMoney(prop.cost):''}${owner?' · '+e(owner.name):''}">
    ${prop?`<i></i><span>${getLandmark(prop)}</span><b>${e(tile.label)}</b><small>${stopState(prop).ev} EV</small>${slot.mortgaged?'<em>M</em>':slot.hasHQ||slot.centers?'<em>★</em>':''}`:`<span>${icon}</span><b>${short[tile.type]||name}</b>`}
    ${pawns.length?`<div class="pawns5">${pawns.map(a=>`<span data-pawn="${a.id}" class="token piece">${piece(a)}</span>`).join('')}</div>`:''}</button>`
 }).join('')
 return `<div class="board-wrap wood5"><div class="surface5 ${s.options.compact?'compact':''}">${ring}
 <section class="felt5">
 <header><span>★ &nbsp; NORTHEAST &nbsp; ★</span><button data-zoom5>⤢ Zoom</button></header>
 <div class="map5"><strong>WEST</strong><div class="map-container">${renderUSMapSVG(s,true)}<div id="hover-lens" class="hover-lens"></div></div><strong>SOUTH</strong></div>
 <div class="pack5">${Object.entries(decks).map(([k,[icon,name]])=>`<button class="${k}" data-deck5="${k}"><b>${icon}</b> ${name}</button>`).join('')}</div>
 <div class="turn5"><div class="who5"><b style="color:${p.color}">${e(p.name)}</b> · ${formatMoney(p.cash)} · <span title="${p.approval} Public Approval">${p.approval} appr.</span><div class="hand5">${hand(p)}</div></div>${dice}${actions}</div>
 <div class="ticker5" title="${e(s.goldText||'')}">${e(s.goldText||'Roll three dice to move. The gold die adds a campaign event.')}</div>
 <footer>★ &nbsp; MIDWEST &nbsp; ★</footer>
 </section></div></div>`
}
export function investPanel(s,show,refresh){
 const p=getCurrentPlayer(s)
 const items=upgrades(s,p)
 show({title:'State influence · '+formatMoney(p.cash),body:`<p>One investment per turn. Small states pay in full immediately. Complete a property set for 20% off buildings, 25% higher charges and +1 defense.</p>${items.length?'':'<p>All your active endorsements are at full strength. Acquire a state worth more than 12 votes to expand.</p>'}`,
 buttons:items.map(({prop,from,to,cost})=>({label:prop.state+' · '+from+' → '+to+' EV · '+formatMoney(cost),disabled:p.cash<cost||p.invested===s.turnCount,onClick:()=>{invest(s,p,prop.id);refresh()}}))})
}
export function bindTable(s,ui,show,refresh){
 const p=getCurrentPlayer(s)
 const disabled=p.isAI||s.phase!=='rolling'||ui.moving||ui.diceRolling
 for(const btn of document.querySelectorAll('[data-invest5]')){
   btn.disabled=disabled
   btn.onclick=()=>investPanel(s,show,refresh)
 }
 const wrap=document.querySelector('.wood5')
 wrap.classList.toggle('zoomed5',!!ui.zoom)
 for(const b of document.querySelectorAll('[data-zoom5]')){
   b.textContent=ui.zoom?'⊖ Fit':'⊕ Zoom'
   b.onclick=()=>{ui.zoom=!ui.zoom;wrap.classList.toggle('zoomed5',ui.zoom);b.textContent=ui.zoom?'⊖ Fit':'⊕ Zoom'}
 }
 for(const btn of document.querySelectorAll('[data-deck5]')){
   btn.disabled=disabled
   const [icon,title,description]=decks[btn.dataset.deck5]
   btn.onclick=()=>show({title,body:`<div class="draw5 ${btn.dataset.deck5}">${icon} &nbsp; ${title}</div><p>${description}</p><p>Land on the matching space to draw.</p>`})
 }
}
export function junction(s,p,steps,show,go,preview=tile=>tile.label){
 const d=p.direction
 const distance=wrap(-p.position*d)%SIDE
 if(!steps||distance>=steps)return go(steps)
 const corner=wrap(p.position+distance*d)
 const left=steps-distance
 const price=costOfFlight(p)
 const choices=[]
 function route(label,dir,offset=0,cost=0){
   const dest=wrap(corner+offset+dir*left)
   const side=sideAfter(corner,dir,offset)
   label=label+' '+SIDE_NAMES[side]+' · '+openOnSide(s,side)+' open'
   choices.push({label:'<span>'+label+(cost?' · $'+cost+'M':'')+'</span>'+preview(BOARD_TILES[dest]),disabled:p.cash<cost,onClick:()=>{
     p.cash-=cost
     p.turnAt={corner,dir,offset}
     addLog(s,p.name+' • '+label+' to '+BOARD_TILES[dest].fullName)
     go(steps)
   }})
 }
 route('Keep going through the',d)
 route('Turn back to the',-d)
 route('Cut across to the',d,SIDE*d)
 if(s.options.format!=='grassroots')route('Fly to the',d,SIDE*2,price)
 show({title:'Choose your route · '+BOARD_TILES[corner].fullName,body:`<p>${left} stops remain after the corner. Pick the region you want to campaign in next. Cutting across skips one region and flying skips two. Skipped spaces award no bonuses.</p>`,dismissible:false,backdropCls:'docked trips',buttons:choices})
}
export function stop(s,p,l,show,done){
 const pick=(label,apply,disabled=false)=>({label,disabled,onClick:()=>{apply();addLog(s,p.name+' • '+label);done()}})
 if(l.kind==='airport'){
   const choices=airfields(p).map(a=>pick(a.name+' · $'+a.cost+'M',()=>{p.cash-=a.cost;p.position=a.index},p.cash<a.cost||s.options.format==='grassroots'))
   show({title:l.title,body:'Fly directly to another airport or stay here. Flying ends this move without collecting a payday.',dismissible:false,backdropCls:'docked',buttons:[...choices,pick('Stay here',()=>{})]})
 }else if(l.kind==='convention'){
   show({title:'National Convention',body:'Pick your convention bonus.',dismissible:false,backdropCls:'docked',buttons:[pick('Rally · +3 approval',()=>p.approval+=3),pick('Organize · +2 trade permits',()=>p.tradePermits+=2),pick('Coalition support · +1 Protest',()=>p.protestCards++)]})
 }else if(l.kind==='hearing'){
   show({title:'Congressional Investigation',body:'Resolve a campaign finance inquiry.',dismissible:false,backdropCls:'docked',buttons:[pick('Hire counsel · $50M',()=>p.cash-=50,p.cash<50),pick('Testify · −2 approval',()=>p.approval-=2),pick('Use a pardon',()=>p.pardonCards--,!p.pardonCards)]})
 }else return false
 return true
}
export const rulebook=(options={})=>options.compact?
 `<h3>Quick Play · 40 stops</h3><p>First to 270 of 538 electoral votes wins. ${options.electionRound?`If nobody gets there, the most votes after round ${options.electionRound} wins.`:'No round limit.'} Each shared stop awards all its states together. For example, Maine, New Hampshire and Vermont are one endorsement worth 11 votes.</p>
 <p>Roll the white and blue dice to move. The gold die adds a campaign event. Move clockwise by the full roll, continuing around every corner. Buy endorsements, build on complete sets and contest rival stops.</p>`:`<h3>Tabletop · 80 stops</h3><p>Move with two white dice and the blue travel die. Only the white dice count for doubles. The gold Campaign Die gives $50M, +2 approval, a free ±3 charter, protection from a harmful news card, scandal or charge, a news draw, or an immediate career power.</p>
<p>Paydays are doubled on this board. <strong>Super Tuesday</strong> (campaigns of 40 rounds or more): at the start of round 30 the candidate in last place drops out. With four players, the first drop-out comes at round 20. Their endorsements open up again and their leftover cash is split between the remaining campaigns, so the last two race to 270.</p>
<p>Choose your route at each corner: keep going, turn back to the last region, cut across to skip a region, or fly. Pass Campaign HQ for income, with at least 40 walking steps between repeat paydays. Choose an airport flight for $100M, $75M, $50M or free depending on your vehicle. No paid flights in Grassroots.</p>
<p>Every state is winner-take-all. Most states have one endorsement, the governor. California, Texas, Florida, New York, Illinois and Pennsylvania also have two city mayors. Hold two of the three offices and you win all of that state’s votes. If three candidates each hold one, the governor wins it. Complete a property set for cheaper buildings, higher charges and stronger defense. Three doubles or a penalty card sends you to investigation. Pay the fee, use a pardon or roll doubles to leave.</p>`
