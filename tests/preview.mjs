import assert from 'node:assert/strict'
import { cover, preview } from '../js/edition.js'
import { STATES } from '../js/data/states.js'

const html = cover(false)
const paths = [...html.matchAll(/data-code="([A-Z]{2})"/g)].map(([,code])=>({dataset:{code},style:{}}))
assert.equal(new Set(paths.map(p=>p.dataset.code)).size,51)
const totals = [{},{}]
const bar = {style:{setProperty(key,value){this[key]=value}}}
globalThis.matchMedia = () => ({matches:true})
preview({isConnected:true,querySelectorAll:q=>q.includes('path')?paths:totals,querySelector:()=>bar})
const blue = paths.reduce((n,p)=>n+(p.style.fill==='#467cd2'?STATES[p.dataset.code].ev:0),0)
assert.equal(totals[0].textContent,blue)
assert.equal(totals[1].textContent,538-blue)
assert.equal(bar.style['--blue'],blue/538*100+'%')
