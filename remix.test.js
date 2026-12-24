import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import * as config from './remix.config.js'

const at=name=>new URL(name,import.meta.url),text=name=>readFileSync(at(name),'utf8')
const guide=text('REMIX.md'),prose=guide.replace(/```[^]*?```/g,'')
const quoted=[...prose.matchAll(/`([^`\n]+)`/g)].map(m=>m[1])

test('every file the remix guide names exists',()=>{
 // The example makes cat.js, and the uploader comes from the arcade.
 const files=quoted.filter(q=>/^[\w./-]+(\.\w{2,5}|\/)$/.test(q)&&!/^(name\.|\.)/.test(q)&&!(q.split('.')[0] in config))
   .filter(q=>!['cat.js','openwebarcade.mjs','dist/'].includes(q))
 assert.ok(files.length>30)
 for(const file of files)assert.ok(existsSync(at(file)),file)
})

test('the remix guide and the config file name the same values',()=>{
 const table=prose.split('## Change the numbers')[1].split('\n## ')[0]
 const named=[...table.matchAll(/^\| (`.*?) \|/gm)].flatMap(m=>[...m[1].matchAll(/`([^`]+)`/g)].map(q=>q[1]))
 const find=path=>path.split('.').reduce((value,key)=>value?.[key],config)
 for(const path of named)assert.notEqual(find(path),undefined,path)
 const all=Object.entries(config).flatMap(([group,value])=>
   Array.isArray(value)||typeof value!=='object'?[group]:Object.keys(value).map(key=>group+'.'+key))
 // `coats` belongs to the example.
 assert.deepEqual(all.filter(path=>!named.includes(path)&&path!=='colors.coats'),[])
})

test('the edits of the worked example still fit the code',{skip:existsSync(at('cat.js'))&&'this remix has made them'},()=>{
 const edits=guide.match(/```diff\n([^]*?)```/)[1].split(/^--- /m).slice(1)
 assert.equal(edits.length,5)
 for(const edit of edits){
   const [file,...lines]=edit.trimEnd().split('\n'),code=text(file).split('\n').map(line=>line.trim())
   for(const line of lines.filter(line=>line[0]!=='+'))
     // The page keeps its whole head on one line.
     assert.equal(code.filter(other=>line.startsWith('-<title>')?other.includes(line.slice(1)):other===line.slice(1).trim()).length,1,file+': '+line)
 }
 for(const name of ['paws','catify','meow'])assert.ok(text('docs/remix-cat.js').includes('export function '+name+'('))
})
