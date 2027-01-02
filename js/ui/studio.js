import {records} from '../edition.js'
import {cast} from '../engine/campaign.js'
import {face,OLD_FACES} from './figures.js'
import {token} from './tokens.js'
import {escapeHtml as e} from './render.js'
const logos=['★','✦','◆','☀','♛','⚑']
let theme
function get(){
 try{
  const st=JSON.parse(localStorage.getItem('campaign4.style')||'{}')
  return {...st,face:OLD_FACES[st.face]||st.face}
 }catch{return {}}
}
function save(x){try{localStorage.setItem('campaign4.style',JSON.stringify(x))}catch{}}
export function applyStyle(s){
 const p=s.players.find(p=>!p.isAI)
 if(p)p.brand=get()
}
export function studio(show){
 const st=get(),unlocks=Math.min(6,3+records().filter(r=>r.won).length)
 show({title:'Candidate studio',body:`<div class="studio4"><p>Choose your portrait and campaign button. Each win unlocks another emblem, up to six.</p>
 <div id="preview4"></div>
 <label>Portrait<select id="face4">${cast.map(([name,id])=>`<option value="${id}" ${id===st.face?'selected':''}>${name}</option>`).join('')}</select></label>
 <label>Button<select id="pin4">${logos.slice(0,unlocks).map(f=>`<option ${f===st.pin?'selected':''}>${f}</option>`).join('')}</select></label>
 <label>Bumper sticker<input id="slogan4" maxlength="36" value="${e(st.slogan||'A new chapter')}"></label></div>`,
 buttons:[{label:'Save for next campaign',cls:'btn-primary',onClick:el=>save({...st,face:el.querySelector('#face4').value,pin:el.querySelector('#pin4').value,slogan:el.querySelector('#slogan4').value})}],
 onMount:el=>{
   function update(){
     el.querySelector('#preview4').innerHTML=face(el.querySelector('#face4').value,'#234793',120)+'<h3>'+e(el.querySelector('#pin4').value)+' '+e(el.querySelector('#slogan4').value)+'</h3>'
   }
   el.oninput=update;update()
 }})
}
export function settings(button,show){
 document.body.classList.toggle('light4',!!get().light)
 button('style4',()=>studio(show))
 button('theme4',()=>save({...get(),light:document.body.classList.toggle('light4')}))
 const label=()=>document.querySelector('#music4').textContent=theme&&!theme.paused?'♫ Pause':'♫ Music'
 label()
 button('music4',async()=>{
   theme??=new Audio(new URL('../../theme.mp3',import.meta.url))
   theme.loop=true;theme.volume=.22
   if(theme.paused)await theme.play()
   else theme.pause()
   if(document.querySelector('#music4'))label()
 })
}
export function pauseMusic(){theme?.pause()}
export const piece=(p)=>token(p.piece??p.index,p.color)
