;(()=>{
const host=document.createElement('div')
host.style='position:fixed;bottom:20px;right:18px;z-index:2147483646'
document.documentElement.append(host)
const ui=host.attachShadow({mode:'closed'})
ui.innerHTML=`<style>
section{max-height:85vh;overflow:auto;background:#102539;color:white;border-radius:16px;padding:17px;width:270px;font:14px/1.6 system-ui;box-shadow:0 6px 30px #10253940}
button,input{font:inherit;border:0;border-radius:8px;padding:7px 11px}
button{cursor:pointer;background:#54e1bf;color:#102539;font-weight:bold}
input{width:100%;box-sizing:border-box;margin:12px 0}
p{color:#bcdae6;overflow-wrap:anywhere}#hide{float:right;padding:0 7px;background:transparent;color:white}
</style><button id="open">等卡</button><section hidden><button id="hide">×</button><b>AutoDL　等卡助手 2.6.0</b>
<div style="margin-top:10px">检查间隔 <select id="pace" style="padding:5px;border-radius:5px"><option value="1000">1 秒 · 快速</option><option value="3000">3 秒</option><option value="5000">5 秒</option><option value="10000">10 秒</option></select></div>
<select id="pick" aria-label="按名称选择实例" style="width:100%;margin-top:8px;padding:6px"><option value="">按名称选择当前页实例</option></select><input placeholder="完整实例 ID，多个用逗号分隔"><div id="targets" style="white-space:pre-line;color:#59f6bf;max-height:140px;overflow:auto"></div><p>原机等卡，无等待时限。仅限同页已关机的普通实例，按输入顺序优先开一台。</p>
<button id="go">定位实例</button>
<details id="emergency" style="margin-top:12px;border-top:1px solid #526374;padding-top:10px"><summary style="cursor:pointer">应急克隆 · 可选</summary>
<div style="margin:8px 0">填写一个已关机实例 ID。按同地区、同型号、同卡数循环找机，复制系统盘和数据盘。原机保留。</div>
<button id="dry">演练 · 只选机不提交</button>
<div style="margin:8px 0;color:#ffda9c">正式启动后按实时报价自动创建并开机一台，扩容另计费，不自动关机。</div>
<button id="clone" style="background:#ffcf83;margin-bottom:8px">启动应急克隆 · 同意按量计费</button>
<div>仅提醒模式（不提交）</div><input id="model" placeholder="GPU 型号，如 vGPU-48GB"><label>至少 <input id="units" type="number" min="1" max="16" value="1" style="width:65px"> 张</label>
<button id="find">查找空卡</button></details><button id="bark" style="margin-top:12px;background:transparent;color:#87ebd3;padding:3px 0">iPhone 推送设置 · Bark ↗</button><button id="resend" style="background:transparent;color:#bcdae6;padding:3px 0">核对运行状态并补发 Bark</button></section>`
const $=s=>ui.querySelector(s), field=$('input'),go=$('#go')
function show(on){$('section').hidden=!on;$('#open').hidden=on}
$('#bark').onclick=()=>send('options')
$('#open').onclick=()=>show(true)
$('#hide').onclick=()=>show(false)
chrome.runtime.onMessage.addListener(()=>show($('section').hidden))
const say=t=>$('p').textContent=t, send=(op,data={})=>chrome.runtime.sendMessage({op,...data})
const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'
const all=(s,root=document)=>Array.from(root.querySelectorAll(s)).filter(visible)
const label=e=>e.innerText.trim().replace(/\s+/g,'')
const dialogs=()=>all('[role=dialog],.el-dialog,.el-message-box,.ant-modal-content,.arco-modal,.n-modal').filter(e=>!e.querySelector('[role=dialog],.el-dialog,.el-message-box,.ant-modal-content,.arco-modal,.n-modal'))
function locate(id){
 const rows=all('tr,.el-table__row,[role=row],.vxe-body--row,.arco-table-tr').filter(r=>r.innerText.split(/[^a-zA-Z0-9_-]+/).includes(id))
 return rows.length===1?rows[0]:null
}
function button(root,re){
 const a=all('button,a,[role=button],span,.el-link',root).filter(e=>re.test(label(e)))
 const b=a.filter(e=>!a.some(x=>x!==e&&x.contains(e)))
 return b.length===1&&!b[0].closest(':disabled,[aria-disabled=true],.disabled,.is-disabled')?b[0]:null
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const warnings=()=>all('[role=alert],.el-message,.ant-message,.arco-message,.n-message,.el-notification,.el-notification__content,.el-message-box,.el-dialog,[role=dialog]').map(label).join(' ')
const limited=/(请求|访问|操作)(过于|太)?频繁|限流|TooManyRequests|\b429\b/i
const danger=/验证码|人机验证|余额不足|欠费|价格变动|调价|重新登录|操作受限|包月|包日|充值|续费|升降配置|释放实例|重置|更换配置/
const shortage=/库存不足|空闲.{0,12}不足|没有足够的.{0,8}(GPU|显卡)|暂无空闲|无空闲|余量不足/i
const tips=()=>all('.el-tooltip__popper,.el-popover,[role=tooltip],.el-popper')
const off=r=>r&&/已关机|已停止|^关机$/.test(label(r.cells?.[1]||r))&&!/运行中|启动中|开机中|关机中/.test(label(r))
const power=r=>button(r,/^(有卡开机|正常开机|开机)$/)
let selected=[],job,redraw,sourceMode=false
function highlight(){
 clearInterval(redraw)
 const draw=()=>{
  for(const item of selected){
   const r=locate(item.id),box=item.box
   box.hidden=!r
   if(!r)continue
   const rect=r.getBoundingClientRect()
   const left=Math.max(0,rect.left),right=Math.min(innerWidth,rect.right)
   Object.assign(box.style,{left:left+'px',top:rect.top+'px',width:Math.max(0,right-left)+'px',height:rect.height+'px'})
  }
 }
 for(const item of selected){
  const box=item.box=document.createElement('div')
  box.style='position:fixed;pointer-events:none;box-sizing:border-box;border:4px solid #00b86b;border-radius:9px;background:#08d68420;box-shadow:inset 7px 0 #00b86b'
  ui.prepend(box)
 }
 draw()
 redraw=setInterval(draw,350)
}

function reset(){
 clearInterval(redraw)
 for(const {box} of selected)box?.remove()
 $('#targets').textContent=''
 selected=[];go.textContent='定位实例'
 sourceMode=false
 go.hidden=false
}
const pick=$('#pick')
field.oninput=()=>{pick.value='';reset()}
pick.onchange=()=>{if(!job&&pick.value){field.value=pick.value;reset()}}
let menu='',snapshot='',lastSample=0
function sampleList(){
 if(!/^\/console\/instance\/list\/?$/.test(new URL(location.href).pathname))return
 const choices=[],states=[]
 for(const row of all('tr')){
  if(!row.cells?.[2])continue
  const text=row.cells[0].innerText
  const match=/(?:^|[^\w-])([a-z0-9]{6,32}-[a-z0-9]{5,32})(?![\w-])/i.exec(text)
  if(!match)continue
  const id=match[1]
  if(locate(id)!==row)continue
  const name=text.slice(match.index+match[0].length).replace(/[\uE000-\uF8FF]/g,'').trim().split('\n')[0]
  choices.push([id,name?name+' · '+id:id])
  const status=label(row.cells[1])
  if(/已关机|已停止/.test(status))states.push({id,state:'off'})
  else if(/运行中|已开机/.test(status)&&!/无卡|关机中|重启中/.test(status))states.push({id,state:'running'})
 }
 if(menu!==JSON.stringify(choices)){
  menu=JSON.stringify(choices)
  pick.replaceChildren(new Option('按名称选择当前页实例',''),...choices.map(([id,title])=>new Option(title,id)))
  if(choices.some(([id])=>id===field.value))pick.value=field.value
 }
 const next=JSON.stringify(states)
 if(next!==snapshot||Date.now()-lastSample>4500){
  snapshot=next;lastSample=Date.now()
  send('states',{states}).catch(()=>{snapshot=''})
 }
}
const sampling=setInterval(()=>chrome.runtime.id?sampleList():clearInterval(sampling),1500)
sampleList()
send('hello')
let receiptKey
function statusReceipt(j,status){
 if(job||receiptKey!==j.key)return
 const results={accepted:'Bark 已受理',off:'Bark 未启用',failed:'Bark 发送失败',denied:'Bark 权限不足'}
 say($('p').textContent+' · '+(results[status]||'Bark 结果未知'))
}
$('#resend').onclick=async()=>{
 if(job)return
 const id=field.value.trim()
 const r=/^[A-Za-z0-9_-]{6,80}$/.test(id)&&locate(id)
 const state=r&&label(r.cells?.[1]||r)
 if(!state||!/运行中|已开机/.test(state)||/无卡/.test(state))return say('请输入当前页一台有卡运行中的完整实例 ID。')
 reset()
 const j=job={target:id,manual:true,key:crypto.randomUUID()}
 lock(true);say('只读核对运行状态…')
 const ok=await send('start',{key:j.key,dry:false}).catch(()=>false)
 if(job!==j)return
 if(!ok)return stop('已有任务或扩展不可用，未补发。')
 if(locate(id)!==r||label(r.cells?.[1]||r)!==state)return stop('状态已变化，未补发。')
 stop(id+' 已显示运行中，未操作实例。','running')
}
function stop(note,event){
 const j=job
 if(!j)return
 job=null;j.leave?.();reset();lock(false);show(true)
 say(note||'已停止。已提交的开机请求不会撤回。')
 receiptKey=j.key
 send('stop',{key:j.key,note,event,id:j.target||j.src?.id,manual:j.manual}).then(status=>{if(event)statusReceipt(j,status)}).catch(()=>{if(event)statusReceipt(j,'failed')})
}
window.addEventListener('pagehide',()=>stop())
function sameList(a,b){
 if(a===b)return true
 if(!a||!b)return false
 const x=new URL(a),y=new URL(b)
 if(x.pathname!=='/console/instance/list'||y.pathname!==x.pathname)return false
 for(const u of [x,y])u.searchParams.delete('_random_')
 return x.href===y.href
}
function active(j){
 if(job!==j)return false
 if(!sameList(location.href,j.url)||!chrome.runtime.id){
  stop('扩展或页面已改变，已停止。');return false
 }
 return true
}
function same(j){
 return j.items.every(({id,spec})=>{
  const r=locate(id)
  return off(r)&&label(r.cells?.[2]||r)===spec
 })
}
function lock(on){
 for(const e of [field,$("#pick"),$('#resend'),$('#dry'),$('#pace'),$('#clone'),$('#model'),$('#units'),$('#find')])e.disabled=on
 if(on){go.hidden=false;go.textContent='停止等卡'}
}
go.onclick=()=>prepare(false)
$('#clone').onclick=()=>prepare(true,false)
$('#dry').onclick=()=>prepare(true,true)
async function prepare(cloning,dry=false){
 if(job)return stop()
 const ids=[...new Set(field.value.trim().split(/[,，\s]+/))]
 if(cloning&&ids.length!==1){reset();return say('应急克隆只允许选择一个源实例。')}
 const items=ids.map(id=>({id,row:locate(id)}))
 if(items.some(({id,row})=>!/^[-\w]{6,80}$/.test(id)||/^pro-/i.test(id)||!off(row))||new Set(items.map(x=>x.row)).size!==ids.length){
  reset();return say('请检查完整 ID。每个 ID 必须唯一匹配同页的一台已关机普通实例。')
 }
 if(sourceMode!==cloning||selected.length!==items.length||items.some(({row},i)=>row!==selected[i]?.row||label(row.cells?.[2]||row)!==selected[i].spec)){
  reset()
  selected=items.map(({id,row})=>({id,row,spec:label(row.cells?.[2]||row)}))
  $('#targets').textContent=selected.map(({id,spec},i)=>(i+1)+'. '+id+' · '+spec.replace('查看详情','')).join('\n')
  highlight()
  items[0].row.scrollIntoView({block:'center'})
  if(cloning){
   sourceMode=true
   say(dry?'演练中，禁止提交。':'正在打开克隆页。')
  }else{
  say('请核对 '+ids.length+' 个绿框的规格和价格。仅开一台，将自动确认平台显示的按小时计费弹窗。无等待时限，可随时停止等卡。开机后不会自动关机。')
  go.textContent='确认计费并开始等卡';return
  }
 }
 if(dialogs().length||warnings())return say('请先处理页面弹窗或提示。')
 const j=job={key:crypto.randomUUID(),items:selected,dry,url:location.href,round:0,delay:0}
 lock(true)
 if(!await send('start',{key:j.key,dry:j.dry}).catch(()=>false)){
  if(job===j)stop('已有任务或扩展不可用，请检查其他标签页。')
  return
 }
 if(cloning)return openClone(j).catch(()=>{if(job===j)stop("请在源实例的更多菜单中手动选择克隆实例。")})
 monitor(j).catch(()=>{if(job===j)stop('无法读取页面，已停止，请核对实例状态。')})
}
// Only accept a newly opened tooltip from this row. Never reuse an old popover.
async function inventory(j,row){
 const targets=[...new Set([row.querySelector('.region'),row.querySelector('[aria-describedby]'),row.querySelector('td a'),row.querySelector('td')].filter(Boolean))]
 for(const el of targets.slice(0,3)){
  if(!active(j)||warnings()||dialogs().length)return
  const before=tips()
  const mouse=type=>el.dispatchEvent(new MouseEvent(type,{bubbles:!type.endsWith('enter')&&!type.endsWith('leave'),view:window}))
  j.leave=()=>{j.leave=null;mouse('mouseout');mouse('mouseleave')}
  try{
   mouse('mouseover');mouse('mouseenter')
   for(let k=0;k<8;k++){
    await sleep(100)
    if(!active(j)||warnings()||dialogs().length)return
    if(k<3)continue
    const ref=el.getAttribute('aria-describedby')
    const matches=tips().filter(t=>!before.includes(t)&&(!ref||t.id===ref)&&/GPU空闲\/总量/i.test(label(t)))
    if(matches.length===1){
     const m=label(matches[0]).match(/GPU空闲\/总量[：:]?(\d+)\/(\d+)/i)
     if(m&&+m[1]<=+m[2])return +m[1]
    }
   }
  }finally{j.leave?.()}
 }
}
function backoff(j){
 j.delay=Math.min(300000,j.delay?j.delay*2:15000)
 say('页面提示限流，'+j.delay/1000+' 秒后再查。')
}
async function launch(j,id,row){
 j.target=id
 const b=power(row)
 if(!b)return stop(id+' 有库存，但找不到可用的开机按钮，请手动核对。')
 if(!await send('check',{key:j.key})||!active(j)||!same(j)||locate(id)!==row||power(row)!==b||dialogs().length||warnings()){
  if(job===j)stop('页面或任务已改变，已取消提交。')
  return
 }
 say(id+' 有空卡，正在核对开机结果。')
 b.click()
 let confirmed=false
 for(let k=0;k<80;k++){
  await sleep(250)
  if(!active(j))return
  const d=dialogs(),msg=warnings(),r=locate(id)
  const state=r?label(r.cells?.[1]||r):''
  if(/无卡模式/.test(state)||/开机失败|启动失败/.test(state+msg))return stop(id+' 未确认有卡开机，请核对状态。')
  if(/运行中|已开机/.test(state))return stop(id+' 已显示运行中，请核实 GPU 和计费。','running')
  if(/开机中|启动中/.test(state)||/开机成功|开机请求已提交/.test(msg))return stop(id+' 已出现开机提示，请核实运行状态和计费。','starting')
  if(danger.test(msg)||d.length>1)return stop(id+' 需要人工核对，已停止。')
  if(!d.length&&off(r)&&(shortage.test(msg)||limited.test(msg))){
   if(limited.test(msg))backoff(j)
   else say(id+' 库存不足，继续等待。')
   return
  }
  if(d.length&&!confirmed){
   const t=label(d[0]),ok=button(d[0],/^(确定|确认|确认开机|有卡开机|正常开机)$/)
   const simple=/^(提示|开机|确认开机)?(是否|确定|确认)(要|立即)?(有卡|正常)?开机(吗|该实例|此实例|当前实例)?[?？](取消|确定|确认|确认开机)*$/.test(t)
   // This AutoDL message has no instance ID. Bind it to our original row and exact tariff text.
   const tariff=/^(?:提示|开机确认|确认开机)?确认开机吗[?？]实例将按[￥¥](\d+(?:\.\d{1,4})?)\/(?:小)?时整点扣费[。.]?取消确定$/.exec(t.replace(/[\uE000-\uF8FF]/g,''))
   const hourly=tariff&&Number(tariff[1])>0&&r===row&&off(r)&&label(ok||d[0])==='确定'&&
    !all('input,select,textarea,[role=radio],[role=checkbox]',d[0]).length
   const bound=t.split(/[^\w-]+/).includes(id)&&t.includes('开机')&&!j.items.some(x=>x.id!==id&&t.includes(x.id))
   const gpu=all('label,[role=radio]',d[0]).some(x=>/^(有卡|正常|标准|GPU)(模式)?(开机)?$/i.test(label(x))&&(x.matches('[aria-checked=true]')||x.querySelector('input[type=radio]:checked')))
   if(!ok||!same(j)||(!simple&&!bound&&!hourly)||(/无卡/.test(t)&&!gpu)||/删除|重装|购买|关机并|切换|重启/.test(t))return stop(id+' 的开机弹窗需要手动核对，已停止。')
   if(!await send('check',{key:j.key})||!active(j)||!same(j)||dialogs()[0]!==d[0]||dialogs().length!==1||
      label(d[0])!==t||!ok.isConnected||danger.test(warnings())||(hourly&&locate(id)!==row)){
    if(job===j)stop(id+' 弹窗或任务发生变化，未确认开机。')
    return
   }
   confirmed=true;ok.click()
  }
 }
 stop(id+' 开机结果未确认，已停止全部监控，请检查控制台。')
}
async function monitor(j){
 let misses=0
 while(active(j)){
  const start=Date.now()
  if(!same(j))return stop('目标状态、规格或列表发生变化，已停止全部监控。')
  const report=[]
  let attempted=false
  for(const {id,spec} of j.items){
   const row=locate(id)
   const count=await inventory(j,row)
   if(!active(j))return
   const msg=warnings()
   if(danger.test(msg)||dialogs().length)return stop('出现弹窗或验证，请人工核对。')
   if(limited.test(msg)){backoff(j);break}
   if(msg)return stop('出现其他页面提示，已停止，请核对。')
   if(count===undefined)continue
   report.push(id+' 空闲 '+count)
   const needed=Number(spec.match(/[×*xX](\d{1,2})(?!\d)/)?.[1]||spec.match(/(\d{1,2})张/)?.[1]||1)
   if(count>0&&count>=needed){
    attempted=true
    await launch(j,id,row)
    break
   }
  }
  if(!active(j))return
  if(!attempted&&!limited.test(warnings())){
   j.delay=0
   misses=report.length===j.items.length?0:misses+1
   if(misses>=3&&!report.length)j.delay=Math.min(60000,5000*2**Math.min(4,misses-3))
   say('第 '+(++j.round)+' 轮 · '+(report.join('，')||'暂未读到库存')+(misses?' · 将自动重试':''))
  }
  await sleep(j.delay||Math.max(tempo()-(Date.now()-start),attempted?5000:100))
 }
}
function tempo(){return Number($('#pace').value)||3000}
$('#emergency').ontoggle=()=>{
 if(!job&&sourceMode&&!$('#emergency').open){reset();say('已返回原机等卡。')}
}
async function openClone(j){
 const {row,id}=j.items[0]
 const more=button(row,/^更多$/)
 const menus=()=>{
  const entries=all('li,.el-dropdown-menu__item,[role=menuitem],.ant-dropdown-menu-item,.el-popover div,.el-popover span,a,button').filter(x=>/^(克隆实例|实例克隆|克隆)(新)?$/.test(label(x)))
  return entries.filter(x=>!entries.some(y=>y!==x&&x.contains(y)))
 }
 const fail=()=>{if(job===j)stop('未能确认克隆入口，请手动选择源实例 → 更多 → 克隆实例。')}
 if(!more||menus().length||!active(j)||!same(j)||locate(id)!==row)return fail()
 const trigger=more.closest('button,.el-dropdown-link')||more
 const hover=()=>{
  for(const el of new Set([trigger,trigger.closest('.el-dropdown')||trigger,more.querySelector('span')||more])){
   for(const type of ['mouseover','mouseenter','mousemove'])el.dispatchEvent(new MouseEvent(type,{view:window,bubbles:type!=='mouseenter'}))
  }
 }
 if(trigger.closest('.el-dropdown')||trigger.hasAttribute('aria-describedby'))hover()
 else more.click()
 for(let n=0;n<26;n++){
  await sleep(100)
  if(!active(j))return
  const choices=menus()
  if(!choices.length){
   if(!same(j)||dialogs().length)return fail()
   if(n===5)hover()
   if(n===13)more.click()
   continue
  }
  const link=choices[0]
  const ref=more.getAttribute('aria-controls')||more.getAttribute('aria-owns')
  if(choices.length!==1||!same(j)||locate(id)!==row||dialogs().length||warnings()||
     link.closest('.is-disabled,[aria-disabled=true]')||(ref&&!document.getElementById(ref)?.contains(link)))return fail()
  const spec=j.items[0].spec.replace('查看详情','').match(/^(.+?)[×*xX](\d+)卡?$/)
  const region=label(row.cells[0]).match(/^(.+?区)\/([A-Za-z0-9]+机)/)
  if(!spec||!region)return stop('无法识别源型号、卡数或地区。未克隆。')
  const source=j.src={id,dry:j.dry,model:spec[1],count:+spec[2],region:region[1],machine:region[2],token:j.key}
  if(!await send('source',{key:j.key,source})||!active(j)||!same(j)||!link.isConnected)return fail()
  link.click()
  await copyDialog(j)
  return
 }
 fail()
}
function hostList(){
 const tables=all('table')
 for(const table of tables){
  const headers=all('th',table).map(label)
  const index=headers.findIndex(x=>/空闲GPU|GPU空闲/i.test(x))
  if(index<0)continue
  const root=table.closest('.el-table,.ant-table,.arco-table')||table
  return {root,index,headers,rows:all('tbody tr',root).filter(r=>r.cells.length>index)}
 }
}
function refreshButton(root){
 const buttons=all('button,[role=button]').filter(b=>!b.closest('[role=dialog]')&&!b.disabled&&
  /^(刷新|刷新列表|刷新主机列表|刷新库存|刷新GPU库存)$/.test(label(b)||b.title||b.getAttribute('aria-label')||'')&&
  (root.contains(b)||root.parentElement?.contains(b)||/主机|库存/.test(label(b))))
 return buttons.length===1?buttons[0]:null
}
const normalize=s=>s.toUpperCase().replace(/[\s_-]/g,'')
function candidate(list,model,n){
 return list.rows.find(r=>{
  const m=label(r.cells[list.index]).match(/^(\d+)(?:张|卡)?(?:\/\d+)?$/)
  return m&&+m[1]>=n&&!/维护中|不可用|不可租|已售罄/.test(label(r))&&
    Array.from(r.cells).some(c=>normalize(c.innerText).includes(model))
 })
}
$('#find').onclick=async()=>{
 if(job)return
 const model=normalize($('#model').value),n=Number($('#units').value)
 if(model.length<3||!Number.isInteger(n)||n<1||n>16)return say('请填写 GPU 型号和所需卡数。')
 if(!hostList())return say('请先在官方克隆页筛选地区和型号，确保显示「空闲 GPU」列。')
 reset()
 const j=job={key:crypto.randomUUID(),url:location.href,delay:0}
 lock(true)
 if(!await send('start',{key:j.key,dry:j.dry}).catch(()=>false)){
  if(job===j)stop('已有任务，请先停止原机等卡。')
  return
 }
 try{
  for(let round=1;active(j);round++){
   const list=hostList(),msg=warnings()
   if(danger.test(msg)||dialogs().length)return stop('请先处理页面提示。')
   if(limited.test(msg)){backoff(j);await sleep(j.delay);continue}
   if(msg)return stop('页面出现提示，请先核对。')
   if(!list)return stop('找不到空闲 GPU 列，请检查克隆页。')
   const row=candidate(list,model,n)
   if(row){
    row.scrollIntoView({block:'center'})
    const old=row.style.outline
    row.style.outline='4px solid #00b86b';row.style.outlineOffset='-4px'
    setTimeout(()=>{row.style.outline=old;row.style.removeProperty('outline-offset')},30000)
    return stop('发现候选主机：'+label(row).slice(0,85)+'。请核对型号、报价、数据盘和来源后手动提交。')
   }
   const refresh=refreshButton(list.root)
   say('第 '+round+' 轮 · '+(refresh?'正在检查当前页，未匹配。':'未识别刷新按钮，仅观察当前页变化，可手动刷新列表。'))
   await sleep(tempo())
   if(active(j)&&refresh&&refresh.isConnected&&!warnings()&&!dialogs().length&&
      !all('.el-loading-mask,[aria-busy=true]').length&&refreshButton(list.root)===refresh)refresh.click()
  }
 }catch{if(job===j)stop('克隆页读取失败，未提交订单。')}
}
const one=xs=>xs.length===1?xs[0]:null
const checked=e=>!!e&&(e.matches('.is-active,.is-checked,[aria-checked=true],:checked')||!!e.querySelector('input:checked,[aria-checked=true]'))
function option(text,scope=document){
 return one(all('label',scope).filter(e=>label(e)===text))
}
async function copyDialog(j){
 for(let i=0;i<30;i++){
  await sleep(100)
  if(!active(j))return
  const d=one(dialogs())
  if(!d||!label(d).includes('克隆实例'))continue
  const disk=option('数据盘',d)
  const personalOnly=()=>label(d).includes('克隆后源实例不受影响，不会释放也不会清理数据')&&
   label(d).includes('需要克隆的数据')&&!/克隆给|他人|其他账号|用户名|子账号|接收方|目标账号/.test(label(d))&&
   !all('input:not([type=checkbox]),textarea,select,[role=radio],[role=combobox]',d).length
  const safe=()=>(checked(option('克隆给自己',d))||personalOnly())&&!checked(option('克隆给他人',d))&&checked(option('系统盘',d))&&
   !all('label',d).some(e=>checked(e)&&/转移|地址|释放|他人/.test(label(e)))
  if(!disk||!safe())break
  if(!checked(disk))disk.click()
  await sleep(250)
  if(!active(j))return
  const next=button(d,/^继续$/)
  if(!safe()||!checked(disk)||!next||!same(j)||!d.isConnected||dialogs().length!==1)break
  next.click()
  for(let n=0;n<150&&job===j;n++){
   await sleep(100)
   if(job!==j)return
   const settings=cloneSettings(location.href)
   if(!settings)continue
   if(settings.id!==j.src.id)return stop('克隆来源改变，未提交。')
   clearInterval(redraw)
   for(const item of selected)item.box.remove()
   j.url=location.href;j.extra=settings.extra
   return scanClone(j)
  }
  if(job===j)stop('未检测到同标签页的双盘克隆配置，未提交。')
  return
 }
 stop('未能验证克隆选项。请核对克隆给自己、系统盘和数据盘，未下单。')
}
function cloneSettings(url){
 const u=new URL(url),q=u.searchParams
 const unique=k=>q.getAll(k).length===1?q.get(k):null
 const id=unique('id'),bytes=unique('expand_size'),region=unique('region')
 if(!/\/cloneInstance\/?$/.test(u.pathname)||!id||!region||unique('copy_data_disk')!=='1'||
   q.getAll('use_address').some(Boolean)||!/^\d+$/.test(bytes||'')||!Number.isSafeInteger(+bytes))return null
 return {id,extra:Math.ceil(Number(bytes)/1073741824)}
}

function controls(){
 return all('label').filter(e=>!e.closest('tbody')&&e.querySelector('input[type=radio],input[type=checkbox]')).map(e=>{
  const tag=e.querySelector('.region-tag')
  const text=tag?label(e).replace(label(tag),''):label(e)
  return {e,text,on:checked(e),gpu:text.match(/^(.+?)[（(]\d+\/\d+[）)]$/)}
 })
}
function config(src){
 const choices=controls()
 const gpus=choices.filter(x=>x.gpu)
 const model=one(gpus.filter(x=>normalize(x.gpu[1])===normalize(src.model)))
 const exact=t=>one(choices.filter(x=>x.text===t))
 const needed=[exact('按量计费'),exact(src.region),model,exact(String(src.count))]
 const other=gpus.find(x=>x!==model&&x.on)
 const missing=['按量计费',src.region,src.model,src.count+'卡']
 const idx=needed.findIndex(c=>!c?.on)
 return {ok:idx<0&&!other,change:idx>=0?needed[idx]:other,reason:idx>=0?missing[idx]:'多选型号'}
}
function formMatches(src){return config(src).ok}
function cloneWarnings(){
 return all('.el-message,.ant-message,.el-notification,[role=alert]').filter(e=>!e.closest('.el-alert')&&!/克隆实例仅能在同一地区|严禁使用WebUI/.test(label(e))).map(label).join(' ')
}
function summaryOK(j){
 const text=label(document.body)
 const summary=text.split(/实例规格[：:]/).pop()
 const match=summary.match(/GPU型号(.+?)[*×](\d+)卡/)
 const disk=summary.match(/数据盘免费([\d,]+)GB.*?付费([\d,]+)GB/)
 const owner=summary.replaceAll(':','：').includes('以实例：'+j.src.id+'的系统创建新实例')
 return owner&&match&&normalize(match[1])===normalize(j.src.model)&&+match[2]===j.src.count&&
   (j.extra===0?!disk||Number(disk[2])===0:disk&&Number(disk[2].replaceAll(',',''))===j.extra)
}
function suitable(list,src,extra){
 const result=[]
 for(const row of list.rows){
  const text=label(row),cells=Array.from(row.cells)
  const idle=label(cells[list.index]).match(/^(\d+)(?:张|卡)?(?:\/(\d+))?$/)
  const disk=text.match(/可扩容[:：]([\d,]+(?:\.\d+)?)(GB|TB)/i)
  const machine=cells.flatMap(c=>c.innerText.split(/\s+/)).find(t=>/^[A-Z0-9]+机$/i.test(t))
  const radio=one(Array.from(row.querySelectorAll('input[type=radio]')))
  const model=cells.some(c=>c.innerText.split(/\n/).some(t=>normalize(t.replace(/\s+\d+GB$/i,''))===normalize(src.model)))
  if(!radio||radio.disabled||!radio.value||radio.value==='on'||!model||!machine||machine===src.machine||
     !idle||+idle[1]<src.count||idle[2]&&+idle[1]>+idle[2]||/维护中|不可用|不可租|已售罄/.test(text))continue
  if(extra&&(!disk||!(Number(disk[1].replaceAll(',',''))*(disk[2].toUpperCase()==='TB'?1024:1)>=extra)))continue
  result.push({row,radio,machine})
 }
 return result
}
const expansion=()=>option('需要扩容')
const sizeInput=()=>one(all('input[role=spinbutton],input[type=number],.el-input-number input').filter(e=>!e.closest('.el-pagination')))
function diskReady(extra){
 const check=expansion(),input=sizeInput()
 return extra?checked(check)&&!!input&&Number(input.value)===extra:!checked(check)
}
async function configureDisk(j,extra){
 if(summaryOK(j)&&(!extra||checked(expansion())))return true
 const toggle=expansion()
 if(!!extra!==checked(toggle)){
  if(!toggle)return false
  toggle.click();await sleep(300)
 }
 if(!active(j))return false
 if(extra&&!diskReady(extra)){
  const el=sizeInput()
  if(!el||el.disabled||!checked(toggle))return false
  el.focus();el.value=String(extra)
  for(const event of ['input','change'])el.dispatchEvent(new Event(event,{bubbles:true}))
  el.blur();await sleep(500)
 }
 return active(j)&&diskReady(extra)&&summaryOK(j)
}
const pending=()=>all('.el-loading-mask,[aria-busy=true],button.is-loading').length>0
async function submitClone(j,host){
 const {src,extra}=j,hostID=host.radio.value
 const valid=()=>{
  if(!active(j)||pending()||dialogs().length||cloneWarnings()||!formMatches(src)||!summaryOK(j)||(extra&&!checked(expansion())))return false
  const list=hostList()
  if(!list)return false
  const match=one(suitable(list,src,extra).filter(x=>x.radio.value===hostID&&x.machine===host.machine))
  return !!match?.radio.checked&&!!button(document,/^创建并开机$/)
 }
 if(!host.radio.checked)host.radio.click()
 await sleep(600)
 if(!active(j))return
 if(!formMatches(src)||!await configureDisk(j,extra)||!valid())return false
 await sleep(400)
 if(!valid())return false
 if(j.dry){
  stop('演练完成 · '+host.machine+' · '+src.model+' × '+src.count+' · 扩容 '+extra+' GB。已停在创建并开机前，未下单。')
  return true
 }
 if(j.dry!==false||!await send('commit',{key:j.key,token:src.token,id:src.id})||!valid()){
  if(job===j)stop('提交前复核失败，未下单。')
  return true
 }
 j.submitting=true
 button(document,/^创建并开机$/).click()
 say('已点击创建并开机，等待平台响应。不重复提交。')
 for(let i=0;i<40;i++){
  await sleep(300)
  if(job!==j)return
  if(location.href!==j.url&&new URL(location.href).pathname==='/console/instance/list'){
   return stop('创建后已返回实例列表，请核实新实例与数据盘状态。','review')
  }
  if(!active(j))return
  if(/克隆成功|创建成功|(?:创建|克隆)(?:请求|订单)?已提交|正在拷贝数据盘/.test(warnings()))return stop('平台已返回创建提示。请核实新实例运行状态和数据盘复制进度。','clone')
  if(dialogs().length||warnings())break
 }
 if(job===j)stop('已点击一次创建并开机，结果待核实。请检查弹窗和实例列表，勿重复下单。')
}
// Scan each page before starting a fresh cycle. Never retry an uncertain submission.
function advance(list,j){
 const pager=one(all('.el-pagination'))
 const next=pager?.querySelector('button.btn-next:not(:disabled):not(.disabled)')
 if(next){next.click();return '检查下一页'}
 const first=pager&&one(all('.el-pager li',pager).filter(e=>label(e)==='1'&&!e.classList.contains('active')))
 if(first){first.click();return '返回首页复查'}
 const refresh=refreshButton(list.root)
 if(refresh){refresh.click();return '已刷新库存'}
 const head=one(all('th',list.root).filter(e=>label(e)==='空闲GPU'))
 const sort=head?.querySelector('.sort-caret.'+(head.classList.contains('descending')?'ascending':'descending'))
 if(sort){sort.click();return '重新按空闲量排序'}
 const gpu=controls().find(x=>x.on&&x.gpu&&normalize(x.gpu[1])===normalize(j.src.model))
 if(gpu&&!gpu.e.querySelector(':disabled')){gpu.e.click();return '重新筛选型号'}
 return '等待页面更新'
}
async function scanClone(j){
 const {src,extra}=j
 show(true);$('#emergency').open=false
 $('#targets').textContent=(j.dry?'演练 · 禁止提交':'自动克隆 · 按量计费')+'\n'+src.id+' · '+src.region+' · '+src.model+' × '+src.count+' · 扩容 '+extra+' GB'
 const skip=new Map()
 let last='',round=0
 try{
  while(active(j)){
   const msg=cloneWarnings()
   if(limited.test(msg)){backoff(j);await sleep(j.delay);continue}
   if(dialogs().length||danger.test(msg))return stop('请核对弹窗，未提交。')
   const cfg=config(src),list=hostList()
   if(pending()||!list||!cfg.ok||msg){
    if(!pending()&&!cfg.ok&&cfg.change&&!cfg.change.e.querySelector(':disabled'))cfg.change.e.click()
    say('等待页面 · '+(msg.slice(0,50)||(!cfg.ok?cfg.reason:!list?'主机表':'加载中')))
    await sleep(tempo());continue
   }
   const hosts=suitable(list,src,extra)
   const host=hosts.find(x=>!(skip.get(x.radio.value)>Date.now()))
   if(host){
    say('核对 '+host.machine+' 的配置和数据盘…')
    const done=await submitClone(j,host)
    if(done||job!==j||j.submitting)return
    skip.set(host.radio.value,Date.now()+15000)
    last=host.machine+' 未通过复核：'+(!summaryOK(j)?'摘要':!host.radio.checked?'未选中':!button(document,/^创建并开机$/)?'按钮':'库存或页面状态')+'，继续查找。'
   }else{
    const action=advance(list,j)
    say('第 '+(++round)+' 轮 · '+list.rows.length+' 行 · '+hosts.length+' 台符合 · '+action+'。'+last)
   }
   await sleep(tempo())
  }
 }catch{
  if(job===j)stop(j.submitting?'提交结果未知，勿重复下单。':'页面读取异常，未提交。')
 }
}
})()
