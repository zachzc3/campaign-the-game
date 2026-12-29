// Shared pass-and-play. Only the host runs the game. A guest receives a
// sandboxed board and can invoke visible game controls while holding the turn.
const controls='button,input,select,[data-state],[data-tile-index],[data-region],summary'
const root=()=>document.querySelector('#modal-root').childElementCount?'#modal-root':'#app'
const load=src=>new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.onload=resolve
  script.onerror=reject
  script.src=new URL('./vendor/'+src+'.min.js',import.meta.url)
  document.head.append(script)
})
function bar(){
  const el=document.createElement('div')
  el.className='room'
  document.body.prepend(el)
  el.innerHTML='<span>Connecting…</span> <button>Leave room</button>'
  el.lastChild.onclick=()=>location.reload()
  return el
}
export function lobby(show,start){
  show({title:'Online pass-and-play',body:`<p>For trusted friends. Everyone sees the same board, including private choices. The host sets up the seats and hands over control. Keep the host tab open.</p>
    <p>Uses PeerJS signaling and direct WebRTC. Players can see each other’s network addresses. Some networks block connections.</p>
    <p>For a three-game series choose Advanced → Tournament after hosting. To share between two windows of this browser without a network, select Second screen on both.</p>
    <label>Connection <select id="connection4"><option value="web">Online</option><option value="local">Second screen</option></select></label>
    <label>Invitation code <input id="invite" maxlength="16" autocomplete="off" placeholder="Required to join"></label>`,
    buttons:[{label:'Host room',onClick:el=>connect('',start,el.querySelector('#connection4').value)},
      {label:'Join room',onClick:el=>{
        const code=el.querySelector('#invite').value.trim().toLowerCase()
        if(/^[0-9a-f]{16}$/.test(code))connect(code,start,el.querySelector('#connection4').value)
        else {alert('Enter the 16-character invitation code.');lobby(show,start)}
      }}]})
}
async function connect(invite,start,mode){
  if(document.querySelector('.room'))return
  const panel=bar(), status=panel.firstChild
  document.querySelector('#app').replaceChildren()
  const code=invite||crypto.randomUUID().replaceAll('-','').slice(0,16)
  const fail=()=>status.textContent='Connection failed. Leave and retry.'
  try{
    if(mode==='web'&&!window.Peer)await load('peerjs')
    if(invite&&!window.DOMPurify)await load('purify')
    const id='campaign-board-'+code
    if(mode==='local')return localRoom(id,invite,panel,status,code,start)
    const peer=new Peer(invite?undefined:id)
    const timeout=setTimeout(fail,20000)
    peer.on('error',fail)
    peer.on('open',()=>{
      clearTimeout(timeout)
      if(panel.dataset.connected)return
      panel.dataset.connected='true'
      if(invite)join(peer.connect(id,{reliable:true}),status)
      else {host(peer,panel,status,code);start()}
    })
  }catch{fail()}
}
function host(peer,panel,status,code){
  const guests=new Set()
  let active, revision=0, targets=[],timer
  const hand=document.createElement('select')
  hand.setAttribute('aria-label','Give control')
  hand.add(new Option('Host controls',''))
  panel.insertBefore(hand,panel.lastChild)
  status.textContent='Invite '+code
  hand.onchange=()=>{
    active=[...guests].find(g=>g.peer===hand.value)
    refresh()
  }
  function refresh(){
    if(!guests.size)return
    revision++
    const playing=document.querySelector('.race-strip')
    const view=document.createElement('div')
    targets=[]
    if(playing){
      for(const id of ['app','modal-root','toast-container']){
        const original=document.getElementById(id),copy=original.cloneNode(true)
        if('#'+id===root()){
          const elements=original.querySelectorAll(controls)
          copy.querySelectorAll(controls).forEach((node,i)=>{
            const target=elements[i]
            if(target.id==='btn-new-game'||target.id==='btn-toggle-mute'||target.id==='save-result'||target.textContent.trim()==='Main menu'){node.remove();return}
            node.dataset.remote=targets.push(target)-1
            if(target.matches('input')){
              node.setAttribute('value',target.value)
              node.toggleAttribute('checked',target.checked)
            }
            if(target.matches('select'))Array.from(node.options).forEach((o,j)=>o.toggleAttribute('selected',j===target.selectedIndex))
          })
        }
        view.append(copy)
      }
    }else view.textContent='Waiting for host to launch a campaign…'
    for(const guest of guests)if(guest.open)guest.send({revision,html:view.innerHTML,control:guest===active})
  }
  const observer=new MutationObserver(()=>{
    clearTimeout(timer)
    timer=setTimeout(refresh,100)
  })
  for(const id of ['app','modal-root'])observer.observe(document.getElementById(id),{childList:true,subtree:true,characterData:true})
  let number=0
  peer.on('connection',guest=>{
    guest.on('open',()=>{
      if(guests.size>=3||!confirm('Allow another guest to see this campaign?'))return guest.close()
      guests.add(guest)
      const option=new Option('Guest '+(++number),guest.peer)
      hand.add(option)
      guest.on('close',()=>{option.remove();guests.delete(guest);if(active===guest)active=null})
      guest.on('data',msg=>{
        if(active!==guest||msg?.revision!==revision||!Number.isInteger(msg.index))return
        const target=targets[msg.index]
        if(!target?.isConnected||!target.closest(root())||target.disabled)return
        if(target.matches('select,input') && typeof msg.value==='string'){
          if(target.matches('input:not([type=checkbox]):not([type=radio])')&&!Number.isFinite(Number(msg.value)))return
          target.value=msg.value.slice(0,50)
          target.checked=!!msg.checked
          for(const name of ['input','change'])target.dispatchEvent(new Event(name,{bubbles:true}))
        }else target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))
        refresh()
      })
      refresh()
    })
  })
}
function join(connection,status){
  status.textContent='Waiting for host…'
  const waiting=setTimeout(()=>status.textContent='No connection yet. Try another network.',25000)
  connection.on('open',()=>clearTimeout(waiting))
  connection.on('close',()=>{clearTimeout(waiting);status.textContent='Room closed'})
  connection.on('error',()=>status.textContent='Could not join')
  const frame=document.createElement('iframe')
  frame.setAttribute('sandbox','allow-same-origin')
  frame.title='Shared campaign'
  frame.style='width:100%;height:calc(100dvh - 52px);border:none'
  document.querySelector('#app').replaceChildren(frame)
  const doc=frame.contentDocument
  doc.head.innerHTML=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'"><link rel="stylesheet" href="css/styles.css">`
  connection.on('data',msg=>{
    if(typeof msg?.html!=='string')return
    status.textContent=msg.control?'Your control':'Watching · Host passes control'
    const scroll=doc.querySelector('.modal-body')?.scrollTop||0
    const title=doc.querySelector('.modal-header')?.textContent
    doc.body.innerHTML=DOMPurify.sanitize(msg.html,{FORBID_TAGS:['style','a','form','img','link','meta','iframe','audio','video','animate','use','foreignObject'],FORBID_ATTR:['src','href','srcset','autofocus','formaction']})
    if(title&&doc.querySelector('.modal-header')?.textContent===title)doc.querySelector('.modal-body')?.scrollTo(0,scroll)
    for(const el of doc.querySelectorAll('[data-remote]')){
      const field=el.matches('input,select')
      el.addEventListener(field?'change':'click',e=>{
        if(!msg.control)return
        e.stopPropagation()
        connection.send({index:Number(el.dataset.remote),revision:msg.revision,value:el.value,checked:el.checked})
      })
    }
    doc.body.inert=!msg.control
  })
}

// Same-origin second screen for two windows on the same computer. The room
// code is shared manually. No WebRTC signaling is needed for this transport.
function localLink(id,guestId){
 const channel=new BroadcastChannel(id+'-'+guestId)
 const events={}
 const link={
   peer:guestId,open:true,
   on(event,fn){events[event]=fn},
   send(msg){if(link.open)channel.postMessage({type:'data',msg})},
   close(){
     if(!link.open)return
     channel.postMessage({type:'close'})
     link.open=false
     channel.close()
     events.close?.()
   }
 }
 channel.onmessage=({data})=>{
   if(data.type==='close')link.close()
   else if(data.type==='data')events.data?.(data.msg)
   else if(data.type==='open')events.open?.()
 }
 window.addEventListener('pagehide',()=>link.close(),{once:true})
 link.accept=()=>{events.open?.();if(link.open)channel.postMessage({type:'open'})}
 return link
}
function localRoom(id,invite,panel,status,code,start){
 const discovery=new BroadcastChannel(id)
 if(invite){
   const guestId=crypto.randomUUID()
   join(localLink(id,guestId),status)
   discovery.postMessage(guestId)
 }else{
   host({on(_,incoming){
     discovery.onmessage=({data})=>{
       if(typeof data!=='string'||data.length!==36)return
       const guest=localLink(id,data)
       incoming(guest)
       guest.accept()
     }
   }},panel,status,code)
   start()
 }
 window.addEventListener('pagehide',()=>discovery.close(),{once:true})
}
