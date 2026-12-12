const $=id=>document.getElementById(id)
const local=chrome.storage.local
async function render(note){
 await Bark.restricted
 const {barkKey,barkLast}=await local.get(['barkKey','barkLast'])
 $('test').disabled=!barkKey
 $('clear').disabled=!barkKey
 const enabled=barkKey&&await chrome.permissions.contains(Bark.permission)
 const {observe,history=[]}=await local.get(['observe','history'])
 $('observe').disabled=!enabled
 $('observe').checked=!!(enabled&&observe)
 $('history').textContent=history.map(x=>new Date(x.time).toLocaleString()+' · '+x.id+' · '+x.kind+' · '+({accepted:'已受理',denied:'权限不足',failed:'失败'}[x.status]||x.status)).join('\n')||'暂无记录'
 const last=barkLast?' 上次发送：'+new Date(barkLast.time).toLocaleString()+(barkLast.ok?'，服务已受理。':'，发送失败。'):''
 $('status').textContent=note||(enabled?'已启用。'+last:barkKey?'需要重新授予 Bark 权限。':'尚未启用。')
}
$('observe').onchange=async()=>{
 const on=$('observe').checked
 await local.set({observe:on?Date.now():false})
 await render(on?'全列表开机提醒已启用。':'全列表开机提醒已关闭。')
}
$('save').onclick=async()=>{
 let barkKey
 try{barkKey=Bark.parse($('key').value)}catch(e){$('status').textContent=e.message;return}
 try{
  if(!await chrome.permissions.request(Bark.permission))return render('权限未获批准，设置未更改。')
  await Bark.restricted
  await local.set({barkKey,barkLast:null})
  $('key').value=''
  await render('已启用。点击「发送测试」检查 iPhone 收件情况。')
 }catch{render('保存失败，请检查扩展权限。')}
}
$('test').onclick=async()=>{
 $('test').disabled=true
 $('status').textContent='正在发送…'
 const result=await Bark.push('test').catch(()=>'failed')
 await render(result==='accepted'?'Bark 已受理，请查看 iPhone。':'发送失败，请检查 Key、网络和扩展权限。')
}
$('clear').onclick=async()=>{
 await local.remove(['barkKey','barkLast','observe','history'])
 $('key').value=''
 await chrome.permissions.remove(Bark.permission).catch(()=>{})
 await render('已关闭并清除本地密钥。')
}
render()
