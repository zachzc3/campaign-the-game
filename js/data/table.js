import {BOARD_TILES,CORNER_INDICES} from './board.js'
import {PROPERTIES,PROPERTY_MAP,PROPERTY_SETS,getStateProperties} from './properties.js'
import {REGIONS,REGION_OF} from './regions.js'
import {STATES} from './states.js'

// Keep the exported collections stable for modules holding references to them.
// Only swap boards at match boundaries. An unmarked v4 save is always Legacy.
const legacy={tiles:[...BOARD_TILES],props:[...PROPERTIES],sets:{...PROPERTY_SETS},corners:{...CORNER_INDICES},
 regions:Object.fromEntries(Object.entries(REGIONS).map(([id,r])=>[id,r.states]))}
// Board size. Four sides of SIDE spaces, each starting with a corner.
export const SIDE=20, SIZE=SIDE*4
// Zach's original design: big states need the governor and two mayors, and the
// 25 property sets from his rules. Governors are listed by state code, mayors by id.
const routes={
 northeast:'ME NH VT news MA RI CT JFK NY nyc_mayor buffalo_mayor NJ DE PA philadelphia_mayor pittsburgh_mayor special MD DC',
 south:'VA WV NC SC ATL GA TN special FL miami_mayor orlando_mayor october AL MS LA AR TX houston_mayor dallas_mayor',
 midwest:'OK KS NE MO IA IL chicago_mayor springfield_mayor ORD IN KY OH MI leak WI MN october SD ND',
 west:'MT WY ID news CO UT NV leak NM AZ LAX CA la_mayor sf_mayor special OR WA AK HI'
}
const cityLabels={nyc_mayor:'NYC',buffalo_mayor:'BUF',philadelphia_mayor:'PHL',pittsburgh_mayor:'PIT',miami_mayor:'MIA',orlando_mayor:'ORL',
 houston_mayor:'HOU',dallas_mayor:'DAL',chicago_mayor:'CHI',springfield_mayor:'SPI',la_mayor:'L.A.',sf_mayor:'S.F.'}
const extras={JFK:['airport','New York'],ATL:['airport','Atlanta'],ORD:['airport','Chicago'],LAX:['airport','Los Angeles'],news:['news','Breaking News'],special:['special','Political Influence'],october:['october','October Surprise'],leak:['leak','Scandal']}
const corners=[['donor','National Donor Gala'],['fec','Campaign Headquarters'],['jail','Congressional Investigation'],['audit','National Convention']]
const replace=(obj,data)=>{for(const key of Object.keys(obj))delete obj[key];Object.assign(obj,data)}
export function selectBoard(table){
 const props=[],sets={},tiles=[],regions={},indices={}
 if(table){
   Object.assign(sets,legacy.sets)
   props.push(...legacy.props)
   Object.entries(routes).forEach(([id,line],i)=>{
     const [corner,fullName]=corners[i]
     indices[corner]=tiles.length
     tiles.push({type:'corner',corner,fullName,label:fullName})
     regions[id]=[]
     for(const code of line.split(' ')){
       if(extras[code]){
         const [type,label]=extras[code]
         tiles.push({type,label,fullName:type==='airport'?label+' airport':label})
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
// Every state is winner-take-all: whoever holds every endorsement in a state gets all of its electoral votes.
export function ladder(code){
 return [STATES[code].ev]
}
export function votes(s,code){
 return STATES[code].ev
}

export const faces=['Fundraiser','Momentum','Charter','Protection','News','Power']
export const costOfFlight=p=>[100,75,50,0][p.transport||0]
export const wrap=i=>(i+SIZE)%SIZE
