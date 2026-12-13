// Build the slim list the Pokédex grid loads: id, name, types, stats, sprite.
// Run after fetch-pokemon-data.js: node scripts/build-pokemon-list.js
//
// pokemon-data.json is ~4MB because of moves and abilities, which the grid
// never shows. The damage calculator still loads the full file.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SOURCE = path.join(__dirname, '../public/pokemon-data.json')
const OUTPUT = path.join(__dirname, '../public/pokemon-list.json')

const all = JSON.parse(fs.readFileSync(SOURCE, 'utf8'))
const list = all.map(p => ({ id: p.id, name: p.name, types: p.types, stats: p.stats, sprite: p.sprite }))
fs.writeFileSync(OUTPUT, JSON.stringify(list))
console.log(`${list.length} Pokémon, ${(fs.statSync(SOURCE).size / 1024).toFixed(0)} KB -> ${(fs.statSync(OUTPUT).size / 1024).toFixed(0)} KB`)
