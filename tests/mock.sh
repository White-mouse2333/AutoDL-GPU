#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
browser="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
cat > "$dir/test.html" <<'HTML'
<!doctype html><meta charset=utf-8><title>FAIL</title><body>
<script>
let root, clicks=[], checks=[], mode, confirmed=0
window.onerror=e=>document.title=e
let events=[],stored,commits=0,route=location.href
const mockChrome={runtime:{id:'test',onMessage:{addListener(){}},sendMessage:async m=>{if(m.event)events.push(m.event);if(m.op==='source')stored=m.source;if(m.op==='readSource')return stored;if(m.op==='commit')commits++;return true}}}
function setup(s){
 mode=s;checks=[];clicks=[];confirmed=0
 document.querySelectorAll('table,[role]').forEach(x=>x.remove())
 const table=document.createElement('table')
 document.body.append(table)
 for(const id of ['aaa111','bbb222']){
  const row=table.insertRow()
  row.innerHTML='<td class="region">'+id+'</td><td>已关机</td><td>RTX × 1</td><td><button>开机</button></td>'
  row.cells[0].onmouseenter=()=>{
   checks.push([id,Date.now()])
   if(mode==='limit'){alertMsg('操作频繁');mode='both';return}
   const count=mode==='empty'||mode==='second'&&id==='aaa111'?0:1
   document.body.insertAdjacentHTML('beforeend','<div role="tooltip">GPU 空闲 / 总量：'+count+' / 8</div>')
  }
  row.cells[0].onmouseleave=()=>document.querySelector('[role=tooltip]')?.remove()
  row.querySelector('button').onclick=()=>{
   clicks.push(id)
   if(mode==='lost'){mode='second';alertMsg('库存不足');return}
   if(mode==='unknown')return
   const d=document.createElement('div')
   d.role='dialog'
   d.innerHTML=(mode==='unsafe'?'确认无卡开机吗？':'确认开机吗？')+'<button>确定</button>'
   if(mode.startsWith('rate')){
    const price=mode==='rate-day'?'￥1.98/日':'￥1.98/时'
    d.innerHTML='<i></i> 确认开机吗？ 实例将按'+price+'整点扣费'+(mode==='rate-extra'?'并自动续费':'')+'<button>取消</button><button><span>确定</span></button>'
    d.firstElementChild.nextElementSibling.onclick=()=>{throw Error('unexpected cancel')}
   }
   d.lastElementChild.onclick=()=>{confirmed++;if(mode==='url')route='https://www.autodl.com/console/instance/list?_random_=222';if(mode==='away')route='https://www.autodl.com/console/other';row.cells[1].innerText='运行中';d.remove()}
   document.body.append(d)
  }
 }
 root.querySelector('input').value='aaa111,bbb222'
 click();click()
}
function alertMsg(t){
 const a=document.createElement('div');a.role='alert';a.innerText=t;document.body.append(a);setTimeout(()=>a.remove(),1500)
}
const click=()=>root.querySelector('#go').click()
const wait=ms=>new Promise(r=>setTimeout(r,ms))
function check(value){if(!value){document.title='FAIL '+checks.length+' '+(checks[2]?.[1]-checks[0]?.[1])+' '+mode+' '+clicks+' '+root.querySelector('p').innerText;throw Error(document.title)}}
HTML
sed 's/location.href/route/g;s/chrome.runtime/mockChrome.runtime/g;s/const ui=host/const ui=root=host/' AutoDL-GPU/watch.js >> "$dir/test.html"
cat >> "$dir/test.html" <<'HTML'
;(async()=>{
 setup('empty');await wait(900)
 check(root.querySelector('#targets').innerText.includes('aaa111')&&root.querySelectorAll('div[style*="position: fixed"],div[style*="position:fixed"]').length===2)
 const now=Date.now;Date.now=()=>now()+86400000;await wait(5600);Date.now=now;check(checks.length>=12&&checks[2][1]-checks[0][1]>=995&&!clicks.length);click()
 route='https://www.autodl.com/console/instance/list?_random_=111'
 setup('url');await wait(1900);check(events.join()==='running'&&confirmed===1)
 root.querySelector('input').value='aaa111'
 root.querySelector('#resend').click();await wait(150);check(events.join()==='running,running'&&clicks.length===1)
 setup('away');await wait(1900);check(events.length===2)
 setup('both');await wait(4000);check(clicks.join()==='aaa111'&&confirmed===1)
 setup('second');await wait(1800);check(clicks.join()==='bbb222'&&confirmed===1)
 setup('rate');await wait(1800);check(confirmed===1&&clicks.join()==='aaa111')
 for(const variant of ['rate-day','rate-extra']){
  setup(variant);await wait(1800);check(!confirmed&&clicks.length===1)
 }
 setup('unsafe');await wait(1800);check(!confirmed&&clicks.length===1)
 setup('both');await wait(50);click();await wait(500);check(!clicks.length)
 setup('lost');await wait(8200);check(clicks.join()==='aaa111,bbb222'&&confirmed===1)
 setup('limit');await wait(14000);check(checks.length===1&&!clicks.length);await wait(3000);check(confirmed===1)
 setup('unknown');await wait(23000);check(clicks.length===1&&!confirmed&&root.querySelector('p').innerText.includes('未确认'))
 mode='clone'
 const uiEl=q=>root.querySelector(q)
 const src=document.querySelector('tr')
 src.cells[0].innerText='西北B区 / 376机 aaa111';src.cells[2].innerText='vGPU-48GB * 1卡'
 const more=document.createElement('button');more.textContent='更多';src.lastElementChild.append(more)
 let opened=0,submitted=0,refreshes=0
 more.onclick=()=>{
  document.body.insertAdjacentHTML('beforeend','<div role=menuitem>克隆实例</div>')
  document.querySelector('[role=menuitem]').onclick=()=>{
   opened++
   document.body.insertAdjacentHTML('beforeend','<div role="dialog">克隆实例<label class="is-active">克隆给自己</label><label><input type="checkbox" checked disabled>系统盘</label><label><input type="checkbox" id="disk">数据盘</label><button id="next">继续</button></div>')
   document.getElementById('next').onclick=()=>{check(document.getElementById('disk').checked);document.querySelector('[role=dialog]').remove()}
  }
 }
 const field=uiEl('input')
 uiEl('#emergency').open=true
 uiEl('#clone').click();check(!opened&&uiEl('p').innerText.includes('一个源实例'))
 field.value='aaa111';field.dispatchEvent(new Event('input'))
 const list=src.closest('table')
 for(const dry of [true,false]){
  route='https://www.autodl.com/console/instance/list'
  document.querySelector('[role=menuitem]')?.remove()
  document.getElementById('form')?.remove()
  list.hidden=false
  uiEl(dry?'#dry':'#clone').click()
  await wait(850);check(!document.querySelector('[role=dialog]')&&opened===(dry?1:2))
  list.hidden=true
  route='https://www.autodl.com/cloneInstance?region=west&id=aaa111&copy_data_disk=1&expand_size=107374182401'
  document.body.insertAdjacentHTML('beforeend','<div id="form">'+['西北B区','按量计费','1'].map(x=>'<label><input type=radio checked>'+x+'</label>').join('')+
  '<label><input type=checkbox checked>vGPU-48GB (1/8)</label><label><input type=checkbox id="expand">需要扩容</label><input type=number id="size" value=0><button id="refresh">刷新</button><table><thead><tr><th>主机</th><th>GPU</th><th>空闲GPU</th><th>硬盘</th></tr></thead><tbody><tr><td><input type=radio value="host1">377机</td><td id="gpu">vGPU-48GB Pro</td><td>0/8</td><td id="capacity">可扩容：200GB</td></tr></tbody></table><div id="summary"></div><button id="order">创建并开机</button></div>')
  const by=id=>document.getElementById(id)
  by('order').onclick=()=>{submitted++;alertMsg('创建成功')}
  by('refresh').onclick=()=>refreshes++
  by('size').oninput=()=>by('summary').innerText='实例规格：GPU型号vGPU-48GB*1卡 数据盘免费50GB SSD，付费'+by('size').value+'GB 以实例：aaa111的系统创建新实例'
  await wait(2300);check(refreshes>=2&&!submitted)
  by('gpu').nextElementSibling.innerText='2/8'
  await wait(1500);check(!submitted&&!by('expand').checked)
  by('capacity').innerText='可扩容：100GB';by('gpu').innerText='vGPU-48GB 48GB'
  await wait(2200);check(!submitted&&!commits&&!by('expand').checked)
  by('capacity').innerText='可扩容：101GB'
  await wait(6000);check(submitted===(dry?0:1)&&commits===(dry?0:1)&&by('expand').checked&&by('size').value==='101')
  if(dry)check(uiEl('p').innerText.includes('演练完成'))
 }
 check(events.includes('running')&&events.filter(x=>x==='clone').length===1)
 document.title='PASS'
})()
</script>
HTML
"$browser" --headless --no-first-run --user-data-dir="$dir/profile" --virtual-time-budget=125000 --dump-dom "file://$dir/test.html" > "$dir/result" 2>"$dir/log"
head -c 200 "$dir/result"
grep -q '<title>PASS</title>' "$dir/result"
