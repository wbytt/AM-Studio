const main=$('main');
$('strong').innerHTML='<svg viewBox="0 0 52 30"><path d="M0 15H14M37 15H52M36 1V29" stroke-width="3"/><path d="M14 1L36 15L14 29Z" fill="currentColor"/></svg>AM Studio';
$('.readout small').remove();
$('.labels h2').textContent='中波调幅';
$('.labels span').textContent='载波';
$('.scope footer').innerHTML='<span>载波周期已压缩</span><span>时间 →</span>';
$('.depth').insertAdjacentHTML('afterbegin','<div class="dialface" title="上下拖动或滚轮调整调制深度"><div class="wheel"></div></div>');
$('.depth').append($('#slider'));
$('.depth footer').remove();
$('.tuner').append($('.depth'));
$('.tools').before($('.status'));
const pull=document.createElement('button');
pull.id='pull';pull.textContent='提取声音';pull.setAttribute('aria-pressed',false);
$('.labels').append(pull);
const strip=document.createElement('aside');
strip.append($('.base'),$('.fft'));
main.append(strip);
$('nav').append($('#mute'));
$('nav').before($('.tuner'));
$('nav').before($('.scope'));
$('nav').before(strip);
let target=0,startTime,origin;
pull.onclick=()=>{
 if(muted)return;
 target=1-target;pull.textContent=target?'返回调幅波':'提取声音';
 pull.setAttribute('aria-pressed',!!target);
 if(target){detect=true;update()}
 startTime=performance.now();origin=extraction;requestAnimationFrame(animate);
};
function animate(now){
 const progress=Math.min(1,(now-startTime)/650);
 extraction=origin+(target-origin)*(1-Math.pow(1-progress,4));
 draw();if(progress<1)requestAnimationFrame(animate);
}
$('#mute').addEventListener('click',()=>{pull.disabled=muted;if(muted&&target){target=0;extraction=0;pull.textContent='提取声音';pull.setAttribute('aria-pressed',false)}});
$('#detect').addEventListener('click',()=>{if(target)pull.click()});
const face=$('.dialface');
let startY,startD;
face.onpointerdown=e=>{face.setPointerCapture(e.pointerId);startY=e.clientY;startD=d};
face.onpointermove=e=>{if(face.hasPointerCapture(e.pointerId)){d=clamp(startD+(startY-e.clientY)*100/(innerHeight*.3),0,100);update()}};
face.onwheel=e=>{e.preventDefault();d=clamp(d-Math.sign(e.deltaY),0,100);update()};
for(const b of document.querySelectorAll('button[title]'))b.setAttribute('aria-label',b.title);
update();
