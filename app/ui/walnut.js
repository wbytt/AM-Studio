// Draw only the exposed edges of the cabinet. The signal canvases remain independent.
const wood=document.createElement('canvas');
wood.id='grain';wood.setAttribute('aria-hidden','true');document.body.prepend(wood);
function grain(){
 const w=wood.width=innerWidth,h=wood.height=innerHeight;
 const ctx=wood.getContext('2d'),edge=Math.ceil(Math.min(w*.0165,h*.0265))+1;
 let seed=287;
 function noise(){seed=seed*16807%2147483647;return seed/2147483647}
 function strip(x0,y0,width,height){
  const img=ctx.createImageData(width,height),pixels=img.data;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=x0+i,y=y0+j,k=(j*width+i)*4;
   const u=y+.016*x+4*Math.sin(.008*x+.014*y)+1.3*Math.sin(.021*x+.043*y);
   const shade=125+24*Math.sin(u*.9)+19*Math.sin(2.2*u+Math.sin(x*.011))+14*Math.sin(u*.29)+42*(noise()-.5);
   pixels[k]=pixels[k+1]=pixels[k+2]=shade;pixels[k+3]=255;
  }
  ctx.putImageData(img,x0,y0)
 }
 strip(0,0,w,edge);strip(0,h-edge,w,edge);strip(0,0,edge,h);strip(w-edge,0,edge,h);
}
grain();drawScale();window.addEventListener('resize',grain);

