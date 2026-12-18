'use strict';
const $=q=>document.querySelector(q), radio=document.body.className==='radio', pop=document.body.className==='pop';
const paths={
logo:'M2 10v4M7 6v12M12 2v20M17 7v10M22 10v4',
tone:'M1 12Q6 -6 12 12T23 12',music:'M9 17V6l12-3v13M9 17a3.5 3 0 1 1-3.5-3H9M21 16a3.5 3 0 1 1-3.5-3H21',
pc:'M2 4H22V17H2ZM12 17V21M7 21H17',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6',
full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
settings:'M3 7h5m5 0h8M3 17h10m5 0h3M8 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
stop:'M5 5H19V19H5Z',play:'M6 3V21L21 12Z',pause:'M7 5v14M17 5v14',
tower:'M12 8L7 22M12 8L17 22M9 17H15M8 4Q4 8 8 12M16 4Q20 8 16 12M5 1Q-2 8 5 15M19 1Q26 8 19 15'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const mini=(id,title,sub)=>'<section class="panel '+id+'"><h3>'+title+'<small>'+sub+'</small></h3><canvas id="'+id+'"></canvas></section>';
document.body.innerHTML=`<main>
<header><strong>${icon('logo')} AM Studio</strong><span class="status">模拟发射</span><div class="tools"><button id="pause" title="冻结 / 继续波形（空格）">${icon('pause')}</button><button id="settings" title="调试抽屉">${icon('settings')}</button><button id="full" title="切换全屏">${icon('full')}</button></div></header>
<nav>${['1 kHz 测试音','本地音乐','系统声音','麦克风'].map((s,i)=>'<button>'+icon(['tone','music','pc','mic'][i])+s+'</button>').join('')}</nav>
<section class="tuner"><div class="readout"><small>${icon('tower')} MW · 中波</small><div><b id="freq"></b> kHz</div></div><canvas id="scale" title="拖动调谐 · 滚轮微调 1 kHz" tabindex="0" aria-label="中波调谐"></canvas></section>
<section class="scope"><div class="labels"><h2>${pop?'调幅信号':'AM 调幅波形'}</h2><span>调幅载波</span><button id="detect" aria-pressed="true" title="显示 / 隐藏检波线">二极管检波包络</button></div>
<canvas id="am"></canvas><footer><span>载波周期压缩示意</span><span>时间 →</span></footer></section>
${mini('base','基带音频','AF')}${mini('fft','音频频谱','FFT · 0–5 kHz')}
<section class="panel depth"><h3>调制深度 <b id="percent"></b></h3><div id="slider" tabindex="0" role="slider" aria-label="调制深度"><i></i></div><footer><span>0%</span><span>100%</span></footer></section>
<button id="mute"></button></main>
<dialog><button id="close">×</button><h2>调试抽屉</h2><p>离线视觉原型 · 全部信号均为模拟</p><p>串口　未连接</p><p>缓冲区　— / 4096 B</p><p>音频设备　模拟信号源</p><hr><p>拖动标尺调谐，滚轮微调 1 kHz。</p><p>点击检波图例隐藏或显示包络。空格冻结画面。</p><a href="index.html">返回选稿页 ↗</a></dialog>`;
const dial=document.body.classList.contains('dial');let extraction=0;
let f=1000,d=90,source=1,paused=window.self!==window.top,muted=false,detect=true,t=0;
const sources=[...document.querySelectorAll('nav button')];
function update(){
 if(dial)document.body.style.setProperty('--turn',(d*2.7-135)+'deg');
 $('#freq').textContent=f; $('#percent').textContent=d+'%';
 $('#slider').style.setProperty('--amount',d+'%');
 $('#slider').setAttribute('aria-valuenow',d);
 $('#scale').setAttribute('aria-valuenow',f);
 sources.forEach((b,i)=>b.setAttribute('aria-pressed',i===source));
 $('#mute').innerHTML=muted?icon('play')+'恢复发射':icon('stop')+'停止发射';
 document.body.classList.toggle('off',muted);
 $('.status').textContent=muted?'已静音':paused?'画面冻结':'模拟发射';
 $('#pause').innerHTML=icon(paused?'play':'pause');
 $('#detect').setAttribute('aria-pressed',detect);
 drawScale();draw();
}
sources.forEach((b,i)=>b.onclick=()=>{source=i;update()});
$('#pause').onclick=()=>{paused=!paused;update()};
$('#mute').onclick=()=>{muted=!muted;update()};
$('#detect').onclick=()=>{detect=!detect;update()};
$('#settings').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
window.onkeydown=e=>{if(e.code==='Space'&&!$('dialog').open&&!e.target.matches('button')){e.preventDefault();if(!e.repeat)$('#pause').click()}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Math.round(v)));
function control(el,min,max,get,set,locate){
 el.setAttribute('role','slider');el.setAttribute('aria-valuemin',min);el.setAttribute('aria-valuemax',max);
 const move=e=>{let r=el.getBoundingClientRect();set(clamp(locate(e.clientX-r.x,e.clientY-r.y,r.width,r.height),min,max));update()};
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)};
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)};
 el.onwheel=e=>{e.preventDefault();set(clamp(get()-Math.sign(e.deltaY),min,max));update()};
 el.onkeydown=e=>{let delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[e.key];if(delta){e.preventDefault();set(clamp(get()+delta,min,max));update()}};
}
const pi=Math.PI,tau=2*pi,arc=1.13;
control($('#slider'),0,100,()=>d,v=>d=v,(x,y,w)=>dial?100*(x-3)/(w-6):100*x/w);
control($('#scale'),550,1600,()=>f,v=>f=v,(x,y,w,h)=>550+1050*(radio?.5+Math.atan2(x-w/2,h*.94-y)/(arc*2):(x/w-.042)/.916));
const color=(el,k)=>getComputedStyle(el).getPropertyValue('--'+k).trim();
function canvas(id){
 const el=$('#'+id),w=el.clientWidth,h=el.clientHeight,r=devicePixelRatio;
 if(el.width!==Math.round(w*r)||el.height!==Math.round(h*r)){el.width=Math.round(w*r);el.height=Math.round(h*r)}
 const c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);return [c,w,h,el];
}
function line(c,x,y,X,Y,col,l=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=l;c.strokeStyle=col;c.stroke()}
function drawScale(){
 const [c,w,h,el]=canvas('scale'),ink=color(el,'ink'),accent=color(el,'accent'),size=Math.min(w/(dial?47:43),h*.22);
 c.textAlign='center';c.textBaseline='middle';
 if(radio){
 c.translate(w/2,h*.94);
 let R=Math.min(w*.505,h*.89);
 for(let i=550;i<=1600;i+=10){
 c.save();c.rotate(((i-550)/1050-.5)*2*arc);
 let big=(i-550)%150===0;
 line(c,0,-R,0,-R+(big?.13:i%50===0?.09:.05)*R,ink,big?2.4:1);
 if(big){c.fillStyle=ink;c.font='bold '+R*.092+'px Georgia';c.fillText(i,0,-R*.76)}
 c.restore()}
 c.rotate(((f-550)/1050-.5)*2*arc);line(c,0,0,0,-R*1.04,accent,4);
 for(let radius of [16,10]){c.beginPath();c.arc(0,0,radius,0,tau);c.fillStyle=radius===16?ink:accent;c.fill()}return}
 const pos=i=>w*(.042+.916*(i-550)/1050);
 for(let i=550;i<=1600;i+=10){
 let x=pos(i),big=i%100===0||i===550;
 line(c,x,h*.56,x,h*(big?.25:i%50===0?.36:.44),big?ink:color(el,'muted'),big?2:1);
 if(big&&(!dial||i!==600)){c.fillStyle=ink;c.font='600 '+size+'px Arial';c.fillText(i,x,h*.82)}
 }
 if(dial){c.fillStyle=accent;c.font='bold '+size*.86+'px Arial';for(let ref of [639,720,828,1026]){if(document.getElementById("grain")){const offset=pos(ref)-pos(f),gap=c.measureText(ref).width/2+10;if(Math.abs(offset)>8)c.fillText(ref,pos(ref)+Math.sign(offset)*Math.max(0,gap-Math.abs(offset)),size*.5)}else if(Math.abs(f-ref)>21)c.fillText(ref,pos(ref),size*.5);line(c,pos(ref),h*.18,pos(ref),h*.27,accent,2)}}
 let x=pos(f);c.fillStyle=accent;c.beginPath();c.moveTo(x-7,0);c.lineTo(x+7,0);c.lineTo(x,10);c.fill();line(c,x,2,x,h*.63,accent,3);
}

const N=512,re=new Float64Array(N),im=new Float64Array(N);
function signal(s){
 const sin=Math.sin,p=t*2.2;
 if(!source)return .98*sin(tau*1000*s+p);
 const hz=[0,330,520,210][source],a=tau*hz*s+p;
 if(source===1)return (.62+.08*sin(p))*sin(a)+(.16+.05*sin(p*2))*sin(2*a+.8*sin(p))+(.06+.03*sin(3*p))*sin(3*a+p*.5);
 if(source===2)return .44*sin(a)+.31*sin(a*1.5+p)+.16*sin(3*a)+.08*sin(5*a);
 return (.45+.53*Math.abs(sin(p)))*(.54*sin(a)+.23*sin(2*a)+.14*sin(4*a+p)+.08*sin(8*a));
}
function spectrum(){
 for(let i=0;i<N;i++){re[i]=signal(i/10000)*(.5-.5*Math.cos(tau*i/N));im[i]=0}
 for(let i=1,j=0;i<N;i++){
 let k=N>>1;while(j&k){j^=k;k>>=1}j^=k;
 if(i<j){let x=re[i];re[i]=re[j];re[j]=x}
 }
 for(let n=2;n<=N;n*=2)for(let k=0;k<n/2;k++){
 let a=Math.cos(tau*k/n),b=-Math.sin(tau*k/n);
 for(let i=k;i<N;i+=n){
 let j=i+n/2,x=re[j]*a-im[j]*b,y=re[j]*b+im[j]*a;
 re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;
 }}
}
function draw(){
 const duration=[.0034,.0102,.006,.014][source];
 for(let id of (document.body.classList.contains('air')?['base','fft']:['base','am','fft'])){
 const [c,w,h,el]=canvas(id),am=id==='am',col=color(el,am?'wave':'accent'),mid=h/2;
 if(!w||!h)continue;
 if(id==='fft'){
 spectrum();c.fillStyle=col;
 for(let i=0;i<128;i++){
 let j=i*2,v=Math.max(Math.hypot(re[j],im[j]),Math.hypot(re[j+1],im[j+1]))/128;
 let height=Math.max(2,h*(1+Math.log10(v+1e-8)/4.6));
 c.fillRect(i*w/128,h-height,w/128*.74,height)}
 continue}
 c.globalAlpha=.2;line(c,0,mid,w,mid,color(el,'ink'));
 if(am)for(let x=0;x<w;x+=w/60)line(c,x,mid-4,x,mid+4,color(el,'ink'));
 c.globalAlpha=1;
 if(am&&muted)continue;
 const cycles=48+f*.048;
 function trace(kind,stroke,width){
 const mix=kind===0?extraction:0;const steps=Math.ceil(kind===1?cycles*24:w);
 c.beginPath();
 for(let i=0;i<=steps;i++){
 const u=i/steps,v=signal(u*duration),height=am?mid*.48*((1-mix)+d*.01*v*(1+mix)):mid*.91*v;
 c.lineTo(w*u,mid-height*(kind===1?Math.sin(tau*cycles*u+t*4):kind===2?-1:1))}
 c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke()}
 if(am){
 c.globalAlpha=(dial?1:.83)*(1-extraction);trace(1,col,Math.max(1,w/cycles*(dial?.15:.116)));c.globalAlpha=(dial?.26:.58)*(1-extraction);c.setLineDash([5,5]);trace(2,col,1.6);c.setLineDash([]);c.globalAlpha=1;
 if(detect){c.shadowColor=color(el,'env');c.shadowBlur=radio||dial?0:9;trace(0,color(el,'env'),Math.max(3,h*(dial?.016:.013)));c.shadowBlur=0}
 }else trace(0,col,2.5);
 }}
let last=0;
function frame(now){if(!paused){t+=Math.min(.05,(now-last)/1000);draw()}last=now;requestAnimationFrame(frame)}
window.onresize=update;update();if(window.self===window.top)requestAnimationFrame(frame);







