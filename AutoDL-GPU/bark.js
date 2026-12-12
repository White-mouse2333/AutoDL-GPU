// Loaded only in the service worker and the extension's own options page.
const Bark=(()=>{
 const permission={origins:['https://api.day.app/*']}
 const local=chrome.storage.local
 const restricted=local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
 const messages={
  test:['测试通知','你的 iPhone 已收到 AutoDL 等卡助手的测试消息。'],
  running:['实例已运行','目标实例已显示运行中。请检查 GPU 和计费，用完及时关机。'],
  starting:['开机请求已受理','平台已显示开机提示，请核对实例是否运行。'],
  review:['请核对克隆结果','创建操作后页面已返回列表，请核对新实例和数据盘，勿重复下单。'],
  clone:['克隆进度提醒','平台已返回创建提示，请核对新实例状态和数据盘复制进度。']
 }
 function parse(value){
  const raw=value.trim()
  const key=raw.match(/^https:\/\/api\.day\.app\/([a-zA-Z0-9_-]+)(?:[/?#].*)?$/)?.[1]||raw
  if(!/^[a-zA-Z0-9_-]{8,128}$/.test(key))throw Error('请输入设备 Key 或 https://api.day.app/ 开头的完整推送链接。')
  return key
 }
 async function push(kind){
  if(!Object.hasOwn(messages,kind))return 'ignored'
  await restricted
  const {barkKey}=await local.get('barkKey')
  if(!barkKey)return 'off'
  const [title,body]=messages[kind]
  let ok=false
  try{
   if(!await chrome.permissions.contains(permission))return 'denied'
   const res=await fetch('https://api.day.app/push',{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',
    signal:AbortSignal.timeout(8000),
    body:JSON.stringify({device_key:barkKey,title:'AutoDL · '+title,body,group:'AutoDL'})
   })
   ok=res.ok&&(await res.json()).code===200
  }catch{/* Never log a key, URL or server response. */}
  if((await local.get('barkKey')).barkKey===barkKey)await local.set({barkLast:{ok,time:Date.now()}})
  return ok?'accepted':'failed'
 }
 return {permission,restricted,parse,push}
})()
