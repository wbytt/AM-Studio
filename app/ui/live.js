const api=()=>window.pywebview.api;
const act=(k,v=null)=>api().action(k,v);
$('dialog').innerHTML=`<button id="done">×</button><h2>演示设置</h2>
<p id="hotkey"></p><label><input id="auto" type="checkbox"> 隐藏窗口时自动静音</label>
<h3>发射板</h3><select id="port"></select><button id="scan">重新扫描</button>
<p id="rf"></p><p id="buf"></p>
<h3>本地音频</h3><select id="file"></select>
<p>将 WAV 或 MP3 拖入窗口即可循环播放。</p>
<h3>录音设备</h3><select id="device"></select><p id="error"></p>
<button id="exit">退出 AM Studio</button>`;
$('#done').onclick=()=>$('dialog').close();
$('#exit').onclick=()=>act('quit');
$('#scan').onclick=()=>act('scan');
$('#auto').onchange=e=>act('auto',e.target.checked);
for(const id of ['file','port','device'])$('#'+id).onchange=e=>act(id,e.target.value);
$('.tools').insertAdjacentHTML('afterbegin','<button id="lock">锁定位置</button>');
$('.tools').insertAdjacentHTML('beforeend','<button id="hide" title="隐藏 F9">−</button><button id="leave" title="退出">×</button>');
$('#full').title='切换全屏 / 画中画';$('#full').onclick=()=>act('pip');
$('#lock').onclick=()=>act('lock');$('#hide').onclick=()=>act('hide');$('#leave').onclick=()=>act('quit');
$('header').onpointerdown=e=>{if(!e.target.closest('button'))act('drag','move')};
$('main').insertAdjacentHTML('beforeend','<div id="size" title="拖动缩放"></div>');
$('#size').onpointerdown=()=>act('drag','size');
$('.scope footer').innerHTML='<span>载波周期压缩示意</span><div id="player"><button id="play"></button><span id="track"></span><div id="timeline"><i></i></div><time></time></div><span>时间 →</span>';
$('#play').onclick=()=>act('play');
$('#timeline').tabIndex=0;
$('#timeline').setAttribute('aria-label','播放进度');
control($('#timeline'),0,100,()=>percent,v=>act('seek',v/100),(x,y,w)=>x*100/w);
let percent=0,setting='',statusText='正在启动',busy=false,tunePending=false;
sources.forEach((b,i)=>b.onclick=()=>act('source',i));
$('#mute').onclick=()=>act('mute',!muted);
const refresh=update;
update=function(){
 refresh();
 $('.status').textContent=statusText+(paused?' · 冻结':'');
 if(window.studioReady&&!tunePending&&setting!==f+'/'+d){
   tunePending=true;setting=f+'/'+d;
   act('tune',[f,d]).finally(()=>{tunePending=false;if(setting!==f+'/'+d)update()});
 }
};
function options(id,items,value){
 const el=$('#'+id);
 if(document.activeElement===el)return;
 const tag=JSON.stringify(items);
 if(el.dataset.tag!==tag){el.replaceChildren(...items.map(([v,l])=>new Option(l,v)));el.dataset.tag=tag}
 el.value=value;
}
const seconds=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
async function poll(){
 if(busy)return;busy=true;
 try{
 const details=$('dialog').open,s=await api().state(details);
 window.studioReady=true;
 if(!paused)live.set(s.wave);
 const old=source+' '+muted+' '+statusText;
 source=s.source;muted=s.mute;
 statusText=muted?'已静音':s.err?'音源异常':s.rf.includes('ERROR')?'载波异常':s.port?'已连接 '+s.port:'未连接 · 预览';
 if(!s.hotkey)statusText+=' · F9 不可用';
 if(old!==source+' '+muted+' '+statusText)update();
 pull.disabled=muted;
 $('#lock').hidden=!s.pip;$('#lock').textContent=s.lock?'解锁位置':'锁定位置';
 document.body.classList.toggle('movable',s.pip&&!s.lock);
 $('#player').hidden=source!==1;
 if(source===1){
  $('#track').textContent=s.track;
  $('#track').title=s.track;
  const play=$('#play');
  if(play.dataset.paused!==String(s.paused)){
    play.dataset.paused=String(s.paused);
    play.innerHTML=icon(s.paused?'play':'pause');
    play.title=s.paused?'继续播放':'暂停音乐';
    play.setAttribute('aria-label',play.title);
  }
  percent=s.length?100*s.pos/s.length:0;
  $('#timeline').setAttribute('aria-valuenow',Math.round(percent));
  $('#timeline i').style.width=percent+'%';
  $('time').textContent=seconds(s.pos)+' / '+seconds(s.length);
 }
 if(details){
 $('#hotkey').textContent=s.hotkey?'F9　显示 / 隐藏窗口':'F9 被占用，请使用托盘菜单';
 $('#auto').checked=s.auto;
 options('port',[['','自动识别 USB 串口'],...s.ports.map(v=>[v,v])],s.selected);
 options('file',s.files.map((v,i)=>[i,v]),s.files.indexOf(s.track));
 options('device',[['','系统默认'],...s.devices.filter(v=>v[2]===(source===2)).map(v=>[v[0],v[1]])],s.device);
 $('#device').disabled=source<2;
 $('#buf').textContent=s.buf.length===3?'缓冲 '+s.buf[0]+' / 4096　欠载 '+s.buf[1]+'　溢出 '+s.buf[2]:'缓冲状态待连接';
 $('#rf').textContent=s.rf||'等待固件';
 $('#error').textContent=s.err;
 }
 }catch(err){$('.status').textContent='连接异常';console.error(err)}
 finally{busy=false}
}
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>e.preventDefault());
window.onresize=()=>update();
let started=false;
function startBridge(){
 if(started)return;
 started=true;poll();setInterval(poll,40);
}
window.addEventListener('pywebviewready',startBridge);
if(window.pywebview?.api)startBridge();
update();
