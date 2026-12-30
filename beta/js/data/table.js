import {BOARD_TILES,CORNER_INDICES} from './board.js'
import {PROPERTIES,PROPERTY_MAP,PROPERTY_SETS,getStateProperties} from './properties.js'
import {REGIONS,REGION_OF} from './regions.js'
import {STATES} from './states.js'

// Keep the exported collections stable for modules holding references to them.
// Only swap boards at match boundaries. An unmarked v4 save is always Legacy.
const legacy={tiles:[...BOARD_TILES],props:[...PROPERTIES],sets:{...PROPERTY_SETS},corners:{...CORNER_INDICES},
 regions:Object.fromEntries(Object.entries(REGIONS).map(([id,r])=>[id,r.states]))}
export const groups=[
 ['Northern New England','ME NH VT','#19724e'],['Southern New England','MA CT RI','#895585'],
 ['Mid-Atlantic','NY NJ PA','#305da5'],['Chesapeake','DE MD DC','#168195'],
 ['Appalachia','VA WV KY TN','#8b4733'],['Atlantic South','NC SC GA FL','#db8234'],
 ['Deep South','AL MS LA','#944358'],['Gulf Interior','AR TX','#24877b'],
 ['Southern Plains','OK KS NE','#a4591d'],['Heartland','MO IA','#437842'],
 ['Industrial Midwest','IL IN OH','#5357a7'],['Great Lakes','MI WI MN','#3089b9'],
 ['Northern Plains','ND SD MT','#765138'],['Mountain West','WY ID CO UT','#82498c'],
 ['Desert Southwest','NM AZ NV','#cb4a36'],['Pacific Coast','CA OR WA','#15697b'],
 ['Noncontiguous','AK HI','#4464b6']
]
const routes={
 northeast:'ME NH VT news MA RI CT JFK NY NJ PA special DE MD DC',
 south:'VA WV KY TN NC SC ATL GA FL october AL MS LA AR TX',
 midwest:'OK KS NE MO IA IL ORD IN OH leak MI WI MN SD ND',
 west:'MT WY ID CO UT news NM AZ NV LAX CA OR WA AK HI'
}
const extras={JFK:['airport','New York'],ATL:['airport','Atlanta'],ORD:['airport','Chicago'],LAX:['airport','Los Angeles'],news:['news','Breaking News'],special:['special','Political Influence'],october:['october','October Surprise'],leak:['leak','Scandal']}
const corners=[['donor','National Donor Gala'],['fec','Campaign Headquarters'],['jail','Congressional Investigation'],['audit','National Convention']]
const replace=(obj,data)=>{for(const key of Object.keys(obj))delete obj[key];Object.assign(obj,data)}
export function selectBoard(table){
 const props=[],sets={},tiles=[],regions={},indices={}
 if(table){
   groups.forEach(([name,codes,color],i)=>{
     const id='coalition'+i
     sets[id]={id,name,color,textColor:'#fff'}
     for(const code of codes.split(' ')){
       const source=legacy.props.find(p=>p.state===code)
       props.push({...source,cost:tablePrice(source.cost,STATES[code].ev),setId:id,name:STATES[code].name+' endorsement',shortName:code})
     }
   })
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
         regions[id].push(code)
         const p=props.find(x=>x.state===code)
         tiles.push({type:'property',propertyId:p.id,label:code,fullName:p.name})
       }
     }
   })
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
// Every state is winner-take-all: whoever wins a state gets all of its electoral votes.
export function ladder(code){
 return [STATES[code].ev]
}
export function votes(s,code){
 return STATES[code].ev
}
// Big states used to be bought in influence steps. They now cost about what a
// fully built state cost before, paid once, so a 55-vote California is no bargain.
export function tablePrice(cost,ev){
 const steps=ev<=12?0:ev<=18?1:3
 return Math.round(cost*(1+.55*steps)/5)*5
}
export const faces=['Fundraiser','Momentum','Charter','Protection','News','Power']
export const costOfFlight=p=>[100,75,50,0][p.transport||0]
export const wrap=i=>(i+64)%64
