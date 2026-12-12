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
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(!s.tab)return
 if(m.op==='options'){chrome.runtime.openOptionsPage().then(()=>reply(true),()=>reply(false));return true}
 serial(async()=>{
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
   if(notify)return {notify:m.event}
  }
  return true
 }).then(async result=>{
  if(!result?.notify)return reply(result)
  const status=await Bark.push(result.notify).catch(()=>'failed')
  if(status==='failed'||status==='denied')chrome.notifications.create({type:'basic',iconUrl:'icon.png',title:'Bark 推送失败',message:'请检查扩展的 Bark 设置。此错误不会重试开机。'}).catch(()=>{})
  reply(status)
 },()=>reply(false))
 return true
})
function release(tab){
 serial(async()=>{if((await db.get('job')).job?.tab===tab)await db.remove('job')})
}
chrome.tabs.onRemoved.addListener(release)
chrome.tabs.onUpdated.addListener((tab,info)=>{if(info.discarded)release(tab)})
