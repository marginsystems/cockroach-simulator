import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gamepad} from './pad.js'

function device(){
 return {id:'test',index:0,mapping:'standard',connected:true,axes:[0,0],
   buttons:Array.from({length:16},()=>({pressed:false}))}
}

test('the stick has a circular dead zone and the D-pad takes priority without a diagonal speed bonus',()=>{
 const p=device(),g=gamepad(()=>[null,{connected:true,mapping:''},p])
 p.axes=[.1,-.1]
 assert.equal(g.poll(true).used,false)
 assert.deepEqual(g.move,{x:0,y:0})
 p.axes=[0,-.58]
 assert.ok(g.poll(true).used)
 assert.ok(Math.abs(g.move.y+.5)<1e-6)
 assert.equal(g.poll(true).used,false)
 p.buttons[13].pressed=p.buttons[14].pressed=true
 const {x,y}=g.poll(true)
 assert.ok(x<0&&y>0)
 assert.ok(Math.abs(Math.hypot(x,y)-1)<1e-6)
})

test('one press per button, even when held through a menu or a focus change',()=>{
 const p=device(),g=gamepad(()=>[p])
 p.buttons[0].pressed=true
 const first=g.poll(true)
 assert.ok(first.used&&!first.a)
 for(const [index,name] of [[0,'a'],[2,'xButton'],[3,'yButton'],[9,'start']]){
   p.buttons[index].pressed=false
   g.poll(true)
   p.buttons[index].pressed=true
   assert.ok(g.poll(true)[name])
   assert.equal(g.poll(true)[name],false)
   assert.equal(g.poll(false)[name],false)
   assert.equal(g.poll(true)[name],false)
   g.reset()
   assert.equal(g.poll(true)[name],false)
 }
})

test('unplugging stops movement, and another controller cannot inherit a press',()=>{
 const p=device(),q=device(),g=gamepad(()=>[p,q])
 q.index=1
 p.axes=[1,0]
 g.poll(true)
 assert.equal(g.move.x,1)
 p.connected=false
 q.buttons[9].pressed=true
 assert.equal(g.poll(true).start,false)
 assert.deepEqual(g.move,{x:0,y:0})
 q.connected=false
 assert.equal(g.poll(true).connected,false)
 q.connected=true
 assert.equal(g.poll(true).start,false)
})

test('an unfocused page never polls and a blocked iframe only asks once',()=>{
 let calls=0
 const g=gamepad(()=>{calls++;throw new DOMException('Blocked','SecurityError')})
 g.poll(false)
 assert.equal(calls,0)
 assert.equal(g.poll(true).connected,false)
 assert.equal(g.poll(true).used,false)
 assert.equal(calls,1)
})

test('stage selection advances once per deliberate sideways gesture',()=>{
 const p=device(),g=gamepad(()=>[p])
 p.axes=[1,0]
 assert.equal(g.poll(true).select,0)
 p.axes=[0,0]
 g.poll(true)
 p.buttons[14].pressed=true
 assert.equal(g.poll(true).select,-1)
 assert.equal(g.poll(true).select,0)
 p.buttons[14].pressed=false
 g.poll(true)
 p.axes=[1,0]
 assert.equal(g.poll(true).select,1)
})
