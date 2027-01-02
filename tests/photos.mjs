import assert from 'node:assert/strict'
import {existsSync, readdirSync} from 'node:fs'
import {PHOTOS} from '../js/data/photos.js'
import {PROPERTIES} from '../js/data/properties.js'
import {selectBoard} from '../js/data/table.js'
import {renderOfficePhotos} from '../js/ui/render.js'
import {renderUSMapSVG} from '../js/ui/usmap.js'
import {createGameState, DEFAULT_OPTIONS} from '../js/engine/state.js'

const file = key => new URL(`../img/offices/${key}.webp`, import.meta.url)
for (const [key, entry] of Object.entries(PHOTOS)) {
  assert.ok(existsSync(file(key)), key)
  assert.ok(entry.length === 5 && entry.every(Boolean), key)
}
assert.equal(readdirSync(new URL('../img/offices', import.meta.url)).length, Object.keys(PHOTOS).length)

// Every stop shows a photo, and a Quick Play stop shows one per state it covers
for (const compact of [false, true]) {
  selectBoard(true, compact)
  for (const prop of PROPERTIES) {
    const shown = [...renderOfficePhotos([prop.id]).matchAll(/offices\/(\w+)\.webp/g)].map(m => m[1])
    assert.deepEqual(shown, prop.members || [prop.role === 'mayor' && prop.state !== 'DC' ? prop.id : prop.state])
  }
}

// Two maps on one page must not share gradient ids, or contested states lose their color
const state = createGameState([{careerId: 'senator'}, {careerId: 'tech_mogul'}], {...DEFAULT_OPTIONS, tabletop: true})
state.ownership.houston_mayor.ownerId = state.players[0].id
const ids = () => [...renderUSMapSVG(state).matchAll(/linearGradient id="(\w+)"/g)].map(m => m[1])
const [a, b] = [ids(), ids()]
assert.ok(a.length && !a.some(id => b.includes(id)))
console.log('Office photos and map gradients passed')
