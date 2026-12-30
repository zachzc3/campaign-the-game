import {portrait,records} from '../edition.js'
import {escapeHtml as e} from './render.js'
export const faces=['brawler','showstopper','dealmaker','hometown','builder','bigshot']
const logos=['★','✦','◆','☀','♛','⚑']
let theme
function get(){
 try{return JSON.parse(localStorage.getItem('campaign4.style')||'{}')}catch{return {}}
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
 <label>Portrait<select id="face4">${faces.map((f,i)=>`<option value="${f}" ${f===st.face?'selected':''}>Portrait ${i+1}</option>`).join('')}</select></label>
 <label>Button<select id="pin4">${logos.slice(0,unlocks).map(f=>`<option ${f===st.pin?'selected':''}>${f}</option>`).join('')}</select></label>
 <label>Bumper sticker<input id="slogan4" maxlength="36" value="${e(st.slogan||'A new chapter')}"></label></div>`,
 buttons:[{label:'Save for next campaign',cls:'btn-primary',onClick:el=>save({...st,face:el.querySelector('#face4').value,pin:el.querySelector('#pin4').value,slogan:el.querySelector('#slogan4').value})}],
 onMount:el=>{
   function update(){
     el.querySelector('#preview4').innerHTML=portrait({color:'#234793'},{id:el.querySelector('#face4').value}).split('<div')[0]+'<h3>'+e(el.querySelector('#pin4').value)+' '+e(el.querySelector('#slogan4').value)+'</h3>'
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
export function piece(p){
 const paths=[
 'M1 5L9 9L12 3L15 9L23 5L18 15L14 14L16 21L12 19L8 21L10 14L6 15Z',
 'M2 2L10 7H14L22 2L19 16L12 22L5 16ZM6 10L10 15L10 10ZM18 10H14V15Z',
 'M2 3L8 7H16L22 3L20 11H18L16 21H8L6 11H4Z',
 'M2 9Q0 0 9 5H15Q24 0 22 9Q24 21 12 21T2 9ZM9 16H15L12 19Z',
 'M12 1Q20 8 17 14L22 21L14 18L12 23L10 18L2 21L7 14Q4 8 12 1ZM10 9V12H14V9Z',
 'M12 1L15 7L23 6L18 11L21 17L15 15L16 22H8L9 15L3 17L6 11L1 6L9 7Z',
 'M5 3H19L17 16H22V20H2V16H7Z',
 'M4 3H20V18H4ZM6 6V11H18V6ZM8 18H16L21 22H3Z']
 const id=p.piece??p.index
 return id<8?`<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="white" fill-rule="evenodd" d="${paths[id]}"/></svg>`:`<span class="mini4">${portrait(p,{id:faces[(id-8)%6]}).split('<div')[0]}</span>`
}
