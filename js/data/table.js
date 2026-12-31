import {BOARD_TILES,CORNER_INDICES} from './board.js'
import {PROPERTIES,PROPERTY_MAP,PROPERTY_SETS,getStateProperties} from './properties.js'
import {REGIONS,REGION_OF} from './regions.js'
import {STATES} from './states.js'

// Keep the exported collections stable for modules holding references to them.
// Only swap boards at match boundaries. An unmarked v4 save is always Legacy.
const legacy={tiles:[...BOARD_TILES],props:[...PROPERTIES],sets:{...PROPERTY_SETS},corners:{...CORNER_INDICES},
 regions:Object.fromEntries(Object.entries(REGIONS).map(([id,r])=>[id,r.states]))}
// Board size. Four sides of SIDE spaces, each starting with a corner.
export let SIDE=20, SIZE=SIDE*4
// Zach's original design: big states need the governor and two mayors, and the
// 25 property sets from his rules. Governors are listed by state code, mayors by id.
// Zach's 14 property sets (Dec 30), with 2016 electoral votes. Every office in a state joins its set.
export const tableSets=[
 ['Northeast','ME NH VT MA RI CT','#19724e'],['New York','NY NJ','#781d7e'],['Pennsylvania','PA MD DE DC','#b57d2c'],
 ['Carolina','VA NC SC','#800020'],['Florida','FL GA','#3d8fd1'],['Deep South','AL MS LA AR','#9a6fb5'],
 ['Texas','TX OK KS','#0b4228'],['Midwest','OH KY TN WV','#e64a2e'],['Great Lakes','MI WI MN','#2f9e66'],
 ['Illinois','IL IN MO','#0f3d75'],['North','ND SD NE IA MT WY ID','#7a4419'],['Southwest','CO UT NV NM AZ','#cb4a36'],
 ['California','CA','#d9b70f'],['Northwest','OR WA AK HI','#15697b']
]
// Each set sits together on the board, so a lap passes through whole regions
const routes={
 northeast:'ME NH VT news MA RI CT JFK NY nyc_mayor buffalo_mayor NJ DE PA philadelphia_mayor pittsburgh_mayor special MD DC',
 south:'VA NC SC ATL GA FL miami_mayor orlando_mayor special AL MS LA AR october OK KS TX houston_mayor dallas_mayor',
 midwest:'TN KY WV OH leak MI WI MN ORD IL chicago_mayor springfield_mayor IN MO october IA NE SD ND',
 west:'MT WY ID news CO UT NV leak NM AZ LAX CA la_mayor sf_mayor special OR WA AK HI'
}
const cityLabels={nyc_mayor:'NYC',buffalo_mayor:'BUF',philadelphia_mayor:'PHL',pittsburgh_mayor:'PIT',miami_mayor:'MIA',orlando_mayor:'ORL',
 houston_mayor:'HOU',dallas_mayor:'DAL',chicago_mayor:'CHI',springfield_mayor:'SPI',la_mayor:'L.A.',sf_mayor:'S.F.'}
const extras={JFK:['airport','New York'],ATL:['airport','Atlanta'],ORD:['airport','Chicago'],LAX:['airport','Los Angeles'],news:['news','Breaking News'],special:['special','Political Influence'],october:['october','October Surprise'],leak:['leak','Scandal']}
const corners=[['donor','National Donor Gala'],['fec','Campaign Headquarters'],['jail','Congressional Investigation'],['audit','National Convention']]
const replace=(obj,data)=>{for(const key of Object.keys(obj))delete obj[key];Object.assign(obj,data)}
// Each + group shares one endorsement. The map still scores each state once.
const compactRoutes={
 northeast:'ME+NH+VT MA+RI CT news NY special NJ PA MD+DE+DC',
 south:'VA NC SC+GA news FL special AL+MS LA+AR TX+OK',
 midwest:'TN+KY OH+WV MI news WI+MN IL IN+MO october IA+NE+KS',
 west:'ND+SD+MT WY+ID+UT CO leak NV+AZ NM news CA OR+WA+AK+HI'
}
export function stopState(prop){
 const st=STATES[prop.state]
 return prop.members?{...st,name:prop.name,ev:prop.members.reduce((sum,c)=>sum+STATES[c].ev,0)}:st
}
export function selectBoard(table,compact=false){
 SIDE=compact?10:20
 SIZE=SIDE*4
 const props=[],sets={},tiles=[],regions={},indices={}
 if(table){
   if(!compact)tableSets.forEach(([name,codes,color],i)=>{
     const id='set'+i
     sets[id]={id,name:name+' Set',color,textColor:'#fff'}
     for(const code of codes.split(' '))for(const p of legacy.props)if(p.state===code)props.push({...p,setId:id})
   })
   Object.entries(compact?compactRoutes:routes).forEach(([id,line],i)=>{
     const [corner,fullName]=corners[i]
     indices[corner]=tiles.length
     tiles.push({type:'corner',corner,fullName,label:fullName})
     regions[id]=[]
     let stopIndex=0
     for(const code of line.split(' ')){
       if(extras[code]){
         const [type,label]=extras[code]
         tiles.push({type,label,fullName:type==='airport'?label+' airport':label})
       }else if(compact){
         const members=code.split('+')
         const base=legacy.props.filter(p=>members.includes(p.state)&&p.role!=='mayor')
           .sort((a,b)=>STATES[b.state].ev-STATES[a.state].ev)[0]
         const group=Math.floor(stopIndex++/4)
         const setId=id+group
         sets[setId]={id:setId,name:REGIONS[id].name+' '+(group+1),color:tableSets[i*3+group][2],textColor:'#fff'}
         const label=members.join('·\u200b')
         const name=members.map(c=>STATES[c].name).join(' + ')
         const prop={...base,members,setId,name,shortName:label}
         prop.cost=Math.min(400,60+10*Math.round(stopState(prop).ev*.8))
         props.push(prop)
         regions[id].push(...members)
         tiles.push({type:'property',propertyId:prop.id,label,fullName:name})
       }else{
         const p=cityLabels[code]?props.find(x=>x.id===code):props.find(x=>x.state===code&&x.role!=='mayor')||props.find(x=>x.state===code)
         if(!regions[id].includes(p.state))regions[id].push(p.state)
         tiles.push({type:'property',propertyId:p.id,label:cityLabels[code]||p.state,fullName:p.name})
       }
     }
   })
   if(tiles.length!==SIZE||props.some(p=>!tiles.some(t=>t.propertyId===p.id)))throw new Error('Tabletop board is incomplete')
 }
 const live=table?{props,tiles,sets,regions,corners:indices}:legacy
 PROPERTIES.splice(0,PROPERTIES.length,...live.props)
 BOARD_TILES.splice(0,BOARD_TILES.length,...live.tiles)
 replace(PROPERTY_MAP,Object.fromEntries(PROPERTIES.map(p=>[p.id,p])))
 replace(PROPERTY_SETS,live.sets)
 replace(CORNER_INDICES,live.corners)
 for(const [id,codes] of Object.entries(live.regions)){
   REGIONS[id].states=codes
   for(const code of codes)REGION_OF[code]=id
 }
 for(const st of Object.values(STATES))st.propsRequired=getStateProperties(st.code).length
}
// Every state is winner-take-all: whoever controls a state gets all of its electoral votes.
export function ladder(code){
 return [STATES[code].ev]
}
export function votes(s,code){
 return STATES[code].ev
}

export const faces=['Fundraiser','Momentum','Charter','Protection','News','Power']
export const costOfFlight=p=>[100,75,50,0][p.transport||0]
export const wrap=i=>(i+SIZE)%SIZE
