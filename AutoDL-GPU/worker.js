importScripts('bark.js')
chrome.action.onClicked.addListener(tab=>chrome.tabs.sendMessage(tab.id,'toggle').catch(()=>{}))
// Serialize claims across tabs, even when the service worker wakes from idle.
let queue=Promise.resolve()
function serial(fn){
 const result=queue.then(fn)
 queue=result.catch(()=>{})
 return result
}
const db=chrome.storage.session
// Only observe transitions in the same tab. A new page snapshot is a baseline.
async function observe(m,s){
 if(!/^https:\/\/(?:www\.)?autodl\.com\/console\/instance\/list\/?(?:[?#]|$)/.test(s.url)||!Array.isArray(m.states))return false
 const {observe,barkKey}=await chrome.storage.local.get(['observe','barkKey'])
 if(!observe||!barkKey)return true
 const key='list:'+s.tab.id,now=Date.now()
 const {[key]:prev={},sent={}}=await db.get([key,'sent'])
 const rows={},alerts=[]
 for(const {id,state} of m.states){
  if(!/^[a-z0-9]{6,32}-[a-z0-9]{5,32}$/i.test(id)||!['off','running'].includes(state))continue
  rows[id]=state
  if(prev.enabled!==observe||now-prev.time>300000)continue
  const before=prev.rows[id]
  if(before==='running'&&state==='off')delete sent[id]
  if(before==='off'&&state==='running'&&!(now-sent[id]?.time<300000)){
   sent[id]={time:now,passive:true}
   alerts.push({id,notify:'running',kind:'列表'})
  }
 }
 // Retain off baselines across short intermediate "starting" states.
 for(const [id,state] of Object.entries(prev.rows||{})){
  if(!rows[id]&&prev.enabled===observe&&now-prev.time<300000&&now-prev.seen?.[id]<300000)rows[id]=state
 }
 const seen=Object.fromEntries(Object.keys(rows).map(id=>[id,m.states.some(x=>x.id===id)?now:prev.seen[id]]))
 await db.set({[key]:{enabled:observe,time:now,rows,seen},sent})
 return alerts.length?alerts:true
}
async function deliver({notify,id,kind}){
 const status=await Bark.push(notify).catch(()=>'failed')
 if(status==='failed'||status==='denied')chrome.notifications.create({type:'basic',iconUrl:'icon.png',title:'Bark 推送失败',message:'请检查扩展的 Bark 设置。此错误不会重试开机。'}).catch(()=>{})
 if(id&&status!=='off')await serial(async()=>{
  const local=chrome.storage.local,{history=[],barkKey}=await local.get(['history','barkKey'])
  if(barkKey)await local.set({history:[{time:Date.now(),id,kind,status},...history].slice(0,20)})
  const {sent={}}=await db.get('sent')
  if(sent[id]){
   if(status==='accepted')sent[id].status=status
   else delete sent[id]
   await db.set({sent})
  }
 })
 return status
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(!s.tab)return
 if(m.op==='options'){chrome.runtime.openOptionsPage().then(()=>reply(true),()=>reply(false));return true}
 serial(async()=>{
  if(m.op==='states')return observe(m,s)
  let {job}=await db.get('job')
  const tab=s.tab.id, doc=s.documentId
  if(job&&(job.tab===tab&&m.op==='hello'&&job.doc!==doc)){
   await db.remove('job');job=null
  }
  if(m.op==='readSource'){
   const {source}=await db.get('source')
   return source&&(source.tab===tab||source.tab===s.tab.openerTabId)&&source.id===m.id&&Date.now()-source.time<900000?source:null
  }
  if(m.op==='start'){
   if(job)return false
   await db.set({job:{tab,doc,key:m.key,dry:m.dry}})
   return true
  }
  if(!job||job.tab!==tab||job.doc!==doc||job.key!==m.key)return false
  if(m.op==='source'){
   await db.set({source:{...m.source,tab,time:Date.now()}})
   return true
  }
  if(m.op==='commit'){
   const {source}=await db.get('source')
   if(job.dry!==false||job.sent||!source||source.token!==m.token||source.id!==m.id)return false
   await db.set({job:{...job,sent:true},source:null})
   return true
  }
  if(m.op==='stop'){
   await db.remove('job')
   const notify=!job.dry&&(job.sent?['clone','review'].includes(m.event):['running','starting'].includes(m.event))
   if(m.note)chrome.notifications.create({type:'basic',iconUrl:'icon.png',title:'AutoDL 等卡助手',message:m.note}).catch(()=>{})
   if(notify){
    if(m.id&&!job.sent){
     const {sent={}}=await db.get('sent')
     if(!m.manual&&sent[m.id]?.passive&&Date.now()-sent[m.id].time<15000)return sent[m.id].status||'pending'
     sent[m.id]={time:Date.now()}
     await db.set({sent})
    }
    return {notify:m.event,id:m.id,kind:job.sent?'克隆':m.manual?'补发':'原机'}
   }
  }
  return true
 }).then(async result=>{
  if(Array.isArray(result))return reply(await Promise.all(result.map(deliver)))
  reply(result?.notify?await deliver(result):result)
 },()=>reply(false))
 return true
})
function release(tab){
 serial(async()=>{await db.remove('list:'+tab);if((await db.get('job')).job?.tab===tab)await db.remove('job')})
}
chrome.tabs.onRemoved.addListener(release)
chrome.tabs.onUpdated.addListener((tab,info)=>{if(info.discarded)release(tab)})
