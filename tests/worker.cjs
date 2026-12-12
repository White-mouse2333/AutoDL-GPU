const assert=require('node:assert/strict')
const event=()=>({addListener(fn){this.run=fn}})
let data={}
global.chrome={
 action:{onClicked:event()},runtime:{onMessage:event()},
 tabs:{onRemoved:event(),onUpdated:event()},
 storage:{session:{get:async()=>data,set:async v=>{Object.assign(data,v)},remove:async k=>{delete data[k]}}}
}
require('../AutoDL-GPU/worker.js')
const send=(id,op,key=id,extra={})=>new Promise(resolve=>chrome.runtime.onMessage.run({op,key,dry:false,...extra},{tab:{id},documentId:String(id)},resolve))
;(async()=>{
 assert.deepEqual(await Promise.all([send(1,'start'),send(2,'start')]),[true,false])
 assert.equal(await send(2,'stop',1),false)
 assert.equal(await send(1,'check'),true)
 chrome.tabs.onRemoved.run(1)
 assert.equal(await send(2,'start'),true)
 const now=Date.now
 Date.now=()=>now()+86400000
 assert.equal(await send(2,'check'),true)
 assert.equal(await send(2,'stop'),true)
 Date.now=now
 assert.equal(await send(1,'start'),true)
 assert.equal(await send(1,'stop'),true)
 const source={id:'aaa111',token:'single'}
 assert.equal(await send(1,'start'),true)
 assert.equal(await send(1,'source',1,{source}),true)
 assert.equal(await send(1,'stop'),true)
 assert.equal(await send(2,'readSource',2,source),null)
 assert.equal((await send(1,'readSource',1,source)).id,source.id)
 assert.equal(await send(1,'start'),true)
 assert.equal(await send(2,'commit',1,source),false)
 assert.equal(await send(1,'commit',1,{...source,token:'wrong'}),false)
 assert.deepEqual(await Promise.all([send(1,'commit',1,source),send(1,'commit',1,source)]),[true,false])
 assert.equal(await send(1,'readSource',1,source),null)
 await send(1,'stop')
 assert.equal(await send(1,'start',1,{dry:true}),true)
 await send(1,'source',1,{source})
 assert.equal(await send(1,'commit',1,source),false)
 console.log('worker PASS')
})()
