let flat=false;
const projection=document.createElement('button');
projection.id='projection';
function caption(){
 projection.innerHTML=(flat?'平面波形':'螺旋示意')+' · 周期压缩 '+ '<svg viewBox="0 0 24 24"><path d="M3 8h17l-4-4M21 16H4l4 4"/></svg>';
 projection.title=flat?'切换到螺旋示意':'切换到平面波形';
}
projection.onclick=()=>{flat=!flat;caption();draw()};
caption();
$('.labels span').replaceWith(projection);
// A moving tuning scale and a projected, amplitude-modulated helix.
$('strong').innerHTML='<svg viewBox="0 0 60 44">'+Array.from({length:7},(_,i)=>'<ellipse cx="'+(12+i*6)+'" cy="22" rx="9" ry="'+(20-Math.abs(i-3)*3.3)+'" transform="rotate(18 '+(12+i*6)+' 22)"/>').join('')+'</svg>中波电台';
$('.readout').innerHTML='<div><b id="freq"></b><em>kHz</em></div>';
$('.scope footer').remove();$('.labels h2').remove();


$('.labels').insertAdjacentHTML('beforeend','<button id="extract" aria-pressed="false"></button>');
$('.depth footer').remove();
$('main').append($('#mute'));
$('header').insertAdjacentHTML('beforeend','<button id="choose" aria-expanded="false"></button>');
const choose=$('#choose'),menu=$('nav'),extract=$('#extract');
function menuOpen(open){
 menu.classList.toggle('open',open);
 choose.setAttribute('aria-expanded',open);
}
choose.onclick=()=>{menuOpen(!menu.classList.contains('open'));if(menu.classList.contains('open'))sources[source].focus()};
function selectSource(){choose.innerHTML=sources[source].innerHTML;menuOpen(false)}
sources.forEach(btn=>btn.addEventListener('click',()=>{selectSource();choose.focus()}));selectSource();
document.addEventListener('pointerdown',e=>{if(!e.target.closest('nav,#choose'))menuOpen(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){menuOpen(false);choose.focus()}});
for(const b of document.querySelectorAll('button[title]'))b.setAttribute('aria-label',b.title);
let target=0,anim,drag;
function toggle(v){
 target=v;extract.setAttribute('aria-pressed',!!v);
 extract.innerHTML=v?'<svg viewBox="0 0 24 24"><path d="M9 5L2 12l7 7M2 12h20"/></svg>返回调幅波':'<svg viewBox="0 0 28 24"><path d="M1 12h7M8 4v16l12-8zM20 4v16M20 12h7"/></svg>演示检波';
 if(v){detect=true;update()}
 cancelAnimationFrame(anim);
 const from=extraction,start=performance.now();
 function step(now){
 const u=Math.min(1,Math.max(0,(now-start)/1050));
 extraction=from+(target-from)*u*u*(3-2*u);
 if(paused||window.self!==window.top)draw();
 if(u<1)anim=requestAnimationFrame(step)
 }
 if(from!==target)anim=requestAnimationFrame(step);
}
toggle(0);extract.onclick=()=>toggle(1-target);
$('#detect').addEventListener('click',()=>{if(target)toggle(0)});
$('#mute').addEventListener('click',()=>{extract.disabled=muted;if(muted){extraction=0;toggle(0)}});
const scale=$('#scale'),span=600;
scale.onpointerdown=e=>{scale.setPointerCapture(e.pointerId);drag={x:e.clientX,f}};
scale.onpointermove=e=>{if(scale.hasPointerCapture(e.pointerId)){f=clamp(drag.f-(e.clientX-drag.x)*span/scale.clientWidth,550,1600);update()}};
scale.onpointerup=e=>{if(Math.abs(e.clientX-drag.x)<3){f=clamp(drag.f+(e.clientX-scale.getBoundingClientRect().left-scale.clientWidth/2)*span/scale.clientWidth,550,1600);update()}};
drawScale=function(){
 const [c,w,h,el]=canvas('scale');
 c.textAlign='center';c.textBaseline='middle';c.font=Math.min(w/43,h*.255)+'px Georgia';
 for(let i=550;i<=1600;i+=5){
 const x=w*(.5+(i-f)/span);if(x<0||x>w)continue;
 let major=i%50===0,lit=Math.abs(i-f)<20;
 line(c,x,h*.2,x,h*(major?.54:i%10===0?.41:.32),major?'#d9c3a4':'#786758',major?1.5:1);
 if(major){c.fillStyle=lit?'#ffce8a':'#d2c1aa';c.fillText(i,x,h*.8)}
 }
 line(c,w/2,h*.04,w/2,h*.6,'#ffb15a',2.5);
 c.fillStyle='#ffc57c';c.beginPath();c.arc(w/2,h*.08,3,0,tau);c.fill();
};
function sculpture(){
 const [c,w,h]=canvas('am'),mid=h/2;
 if(!w||!h)return;
 const dur=[.0034,.0102,.006,.014][source],cycles=56+f*.051;
 const amp=u=>signal(u*dur)*d*.01;
 const rad=u=>mid*.49*(1+amp(u));
 line(c,0,mid,w,mid,'#ffcf8b26');
 if(muted)return;
 const mix=extraction,opacity=Math.max(0,1-mix*1.55);
 c.save();c.globalCompositeOperation='lighter';
 if(opacity){
 const lean=.37*mid/w,steps=Math.ceil(cycles*34),v=t*3.3;
 const glow=c.createLinearGradient(0,0,0,h);
 ['#ffe7b5','#ffae57','#d97633','#793514','#c56b28','#eb8e40','#ffd799'].forEach((col,i)=>glow.addColorStop(i/6,col));
 for(let layer=0;layer<(flat?1:3);layer++){
 c.beginPath();
 for(let k=-Math.ceil(steps*lean);k<=steps*(1+lean);k++){
 const u=k/steps,phase=tau*cycles*u+v+layer*.75,cs=Math.cos(phase);
 const x=flat?u*w:u*w+rad(u)*cs*(.31-layer*.065);
 const y=mid-rad(x/w)*Math.sin(phase);
 c.lineTo(x,y)}
 c.lineWidth=layer?Math.max(1,w/1500):Math.max(1.25,w/1024);
 c.strokeStyle=glow;c.globalAlpha=opacity*[.87,.34,.18][layer];c.stroke()
 }
 }
 if(detect){
 c.globalAlpha=1;
 const a=Math.max(0,(mix-.28)/.72);
 c.beginPath();for(let x=0;x<=w;x+=1){
 const y=mid-mid*.49*((1-a)+amp(x/w)*(1+a));c.lineTo(x,y)}
 for(const [width,col] of [[24,'#ff760519'],[10,'#ff80173c'],[4,'#ffac4566'],[2.4,'#ffdf9f']]){
 c.strokeStyle=col;c.lineWidth=width*Math.max(.8,w/1600);c.stroke()}
 }
 c.restore();
}
const paint=draw;
draw=function(){paint();sculpture()};
update();


