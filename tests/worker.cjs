const assert=require('node:assert/strict')
const event=()=>({addListener(fn){this.run=fn}})
let data={}
global.chrome={
 action:{onClicked:event()},runtime:{onMessage:event()},
 tabs:{onRemoved:event(),onUpdated:event()},
 storage:{session:{get:async()=>data,set:async v=>{Object.assign(data,v)},remove:async k=>{delete data[k]}}}
}
let local={},requests=[]
chrome.storage.local={setAccessLevel:async o=>assert.equal(o.accessLevel,'TRUSTED_CONTEXTS'),get:async()=>local,set:async v=>Object.assign(local,v)}
chrome.permissions={contains:async()=>true}
chrome.notifications={create:async()=>{}}
global.fetch=async(url,opts)=>{
 assert.equal(url,'https://api.day.app/push')
 assert.equal(opts.method,'POST')
 requests.push(JSON.parse(opts.body))
 return {ok:true,json:async()=>({code:200})}
}
global.importScripts=file=>require('node:vm').runInThisContext(require('node:fs').readFileSync(__dirname+'/../AutoDL-GPU/'+file,'utf8')+';global.Bark=Bark')
require('../AutoDL-GPU/worker.js')
const send=(id,op,key=id,extra={})=>new Promise(resolve=>chrome.runtime.onMessage.run({op,key,dry:false,...extra},{url:"https://www.autodl.com/console/instance/list",tab:{id},documentId:String(id)},resolve))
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
 assert.equal(await Bark.push('test'),'off')
 assert.throws(()=>Bark.parse('https://other.example/mock123456'))
 local.barkKey=Bark.parse('https://api.day.app/mock123456/test')
 assert.equal(local.barkKey,'mock123456')
 await send(1,'stop',1,{event:'running'})
 assert.equal(requests.length,0)
 await send(1,'start')
 await send(1,'stop',1,{event:'running',note:'private-id'})
 await send(1,'stop',1,{event:'running'})
 assert.equal(requests.length,1)
 assert(!JSON.stringify(requests).includes('private-id'))
 assert.equal(requests[0].device_key,local.barkKey)
 await send(1,'start')
 await send(1,'source',1,{source})
 await send(1,'commit',1,source)
 await send(1,'stop',1,{event:'clone'})
 assert.equal(requests.length,2)
 assert.match(requests[1].title,/克隆/)
 const a='aaaaaaaaaa-12345678',b='bbbbbbbbbb-12345678'
 const observe=(x,y,tab=1)=>send(tab,'states',tab,{states:[{id:a,state:x},{id:b,state:y}]})
 await observe('off','off')
 await observe('running','running')
 assert.equal(requests.length,2)
 local.observe=Date.now()
 await observe('running','off')
 await observe('running','off',2)
 assert.equal(requests.length,2)
 await observe('running','starting')
 await observe('running','running')
 await observe('running','running',2)
 assert.equal(requests.length,3)
 assert.equal(local.history[0].id,b)
 await observe('off','running')
 await observe('running','running')
 assert.equal(requests.length,4)
 assert.equal(local.history[0].id,a)
 await observe('running','off')
 await send(1,'start')
 await send(1,'stop',1,{event:'starting',id:b})
 await observe('running','running')
 assert.equal(requests.length,5)
 assert(!JSON.stringify(requests).includes(a)&&!JSON.stringify(requests).includes(b))
 global.fetch=async()=>{throw Error('offline')}
 assert.equal(await Bark.push('test'),'failed')
 console.log('worker + Bark PASS')
})()
