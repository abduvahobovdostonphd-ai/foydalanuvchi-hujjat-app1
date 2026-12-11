(function(){
'use strict';
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
var $=function(id){return document.getElementById(id);};
var wrap=$('wrap'),pagesEl=$('pages'),gridEl=$('grid');
var PAD=8,GAP=10;
var L=null,PL=null; // pdfjsLib, PDFLib
var pdf=null,cur=null,pages=[],zoom=1,pageCount=0,encrypted=false,pwd=null;
var tool='view',color='#FFEB3B',width=3,fsize=16;
var annots={},undoA=[],redoA=[],pageUndo=[],dirty=false,night=false;
var dpr=Math.min(2.5,window.devicePixelRatio||1);
var DOCURL='/m/doc.pdf';
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function num(v){return Math.round(v*100)/100;}
function err(m){post('error',m);}
function markDirty(){if(!dirty){dirty=true;}post('dirty','1');}

// ----------------------------------------------------------------- yuklash
function init(){
 L=window.pdfjsLib;PL=window.PDFLib;
 if(!L){err('PDF modul yuklanmadi');return;}
 L.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.min.mjs';
 openDoc(null);
}
function opts(extra){
 var o={wasmUrl:'/pdfjs/wasm/',cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs/standard_fonts/',iccUrl:'/pdfjs/iccs/',isEvalSupported:false,enableXfa:false};
 if(pwd!==null)o.password=pwd;
 for(var k in extra)o[k]=extra[k];
 return o;
}
function openDoc(data,keepScroll){
 var o=data?opts({data:data.slice(0)}):opts({url:DOCURL,disableRange:true,disableStream:true,disableAutoFetch:false});
 var task=L.getDocument(o);
 task.onPassword=function(update,reason){post('needpass',reason===2?'wrong':'first');window.__passCb=function(p){pwd=p;update(p);};};
 return task.promise.then(function(d){
  if(pdf){try{pdf.destroy();}catch(e){}}
  pdf=d;pageCount=d.numPages;encrypted=!!(d._transport&&d._transport._params&&pwd!==null);
  return buildPages(keepScroll);
 }).catch(function(e){
  if(e&&e.name==='PasswordException')return;
  err('PDF ochilmadi: '+(e&&e.message||e));
 });
}
function loadBytes(){
 if(cur)return Promise.resolve(cur);
 return fetch(DOCURL).then(function(r){return r.arrayBuffer();}).then(function(b){cur=new Uint8Array(b);return cur;});
}
function buildPages(keepScroll){
 var tasks=[],i;
 for(i=1;i<=pageCount;i++)tasks.push(i);
 var first=null;
 return pdf.getPage(1).then(function(p){first=p;
  var vp=p.getViewport({scale:1});
  pages=[];
  for(var k=0;k<pageCount;k++)pages.push({n:k,w:vp.width,h:vp.height,vp:vp,page:null,sized:k===0,div:null,cv:null,tl:null,ann:null,hl:null,rend:null,state:0});
  pages[0].page=first;
  return sizeAll();
 }).then(function(){
  build(keepScroll);post('ready',pageCount);post('page',1);
  loadOutline();
 });
}
function sizeAll(){
 // barcha sahifa o'lchamlari (partiyalar bilan)
 var idx=0,B=40;
 function step(){
  if(idx>=pageCount)return Promise.resolve();
  var ps=[];
  for(var k=idx;k<Math.min(pageCount,idx+B);k++)(function(k){ps.push(pdf.getPage(k+1).then(function(p){var vp=p.getViewport({scale:1});var P=pages[k];P.w=vp.width;P.h=vp.height;P.vp=vp;P.page=P.page||p;P.sized=true;}));})(k);
  idx+=B;
  return Promise.all(ps).then(function(){return pageCount>400&&idx>=B*2?Promise.resolve():step();});
 }
 return step();
}
function fitW(){return Math.max(100,wrap.clientWidth-2*PAD);}
function pageCss(P){var w=fitW()*zoom;return {w:w,h:w*P.h/P.w,k:w/P.w};}
function build(keepScroll){
 var y=keepScroll?wrap.scrollTop:0;
 if(io)io.disconnect();
 pagesEl.innerHTML='';
 pages.forEach(function(P){
  var d=document.createElement('div');d.className='pg';d.setAttribute('data-n',P.n);
  P.div=d;P.cv=null;P.tl=null;P.ann=null;P.hl=null;P.state=0;
  pagesEl.appendChild(d);
 });
 layoutPages();
 observe();
 wrap.scrollTop=y;
}
function layoutPages(){
 var maxW=0;
 pages.forEach(function(P){var c=pageCss(P);P.div.style.width=num(c.w)+'px';P.div.style.height=num(c.h)+'px';P.css=c;if(c.w>maxW)maxW=c.w;});
 pagesEl.style.width=(maxW+2*PAD)+'px';
}
var io=null,visible={};
function observe(){
 io=new IntersectionObserver(function(es){
  es.forEach(function(e){var n=+e.target.getAttribute('data-n');visible[n]=e.isIntersecting;if(e.isIntersecting)queue(n);else release(n);});
  updatePageNo();
 },{root:wrap,rootMargin:'1400px 0px'});
 pages.forEach(function(P){io.observe(P.div);});
}
var rq=[],rbusy=false;
function queue(n){var P=pages[n];if(!P||P.state===2||P.state===1)return;if(rq.indexOf(n)<0)rq.push(n);pump();}
function pump(){
 if(rbusy)return;
 // ko'rinib turganini birinchi
 var mid=wrap.scrollTop+wrap.clientHeight/2;
 rq.sort(function(a,b){return Math.abs(pages[a].div.offsetTop-mid)-Math.abs(pages[b].div.offsetTop-mid);});
 var n=rq.shift();if(n===undefined)return;
 rbusy=true;
 renderPage(n).then(function(){rbusy=false;pump();},function(){rbusy=false;pump();});
}
function release(n){
 var P=pages[n];if(!P||P.state===0)return;
 if(P.rend){try{P.rend.cancel();}catch(e){}P.rend=null;}
 if(P.cv){P.cv.width=0;P.cv.height=0;}
 P.div.innerHTML='';P.cv=null;P.tl=null;P.ann=null;P.hl=null;P.state=0;
 var q=rq.indexOf(n);if(q>=0)rq.splice(q,1);
}
function getPageObj(P){return P.page?Promise.resolve(P.page):pdf.getPage(P.n+1).then(function(p){P.page=p;return p;});}
function renderPage(n){
 var P=pages[n];P.state=1;
 return getPageObj(P).then(function(page){
  if(P.state!==1)return;
  var vp1=page.getViewport({scale:1});P.vp=vp1;P.w=vp1.width;P.h=vp1.height;
  var c=pageCss(P);P.css=c;
  P.div.style.width=num(c.w)+'px';P.div.style.height=num(c.h)+'px';
  var sc=c.k*dpr,maxPx=16e6;
  if(vp1.width*sc*vp1.height*sc>maxPx)sc=Math.sqrt(maxPx/(vp1.width*vp1.height));
  var vp=page.getViewport({scale:sc});
  var cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
  cv.style.cssText='width:100%;height:100%;display:block;';
  P.div.innerHTML='';P.div.appendChild(cv);P.cv=cv;
  var ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
  var task=page.render({canvas:cv,canvasContext:ctx,viewport:vp,background:'#ffffff'});P.rend=task;
  return task.promise.then(function(){
   P.rend=null;if(P.state!==1)return;
   P.state=2;
   // matn qatlami
   var tl=document.createElement('div');tl.className='textLayer';tl.style.setProperty('--total-scale-factor',String(c.k));tl.style.setProperty('--scale-factor',String(c.k));P.div.appendChild(tl);P.tl=tl;
   try{
    var TL=new L.TextLayer({textContentSource:page.streamTextContent(),container:tl,viewport:page.getViewport({scale:c.k})});
    TL.render().catch(function(){});
   }catch(e){}
   var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','ann');svg.setAttribute('viewBox','0 0 '+vp1.width+' '+vp1.height);svg.setAttribute('preserveAspectRatio','none');P.div.appendChild(svg);P.ann=svg;
   var hl=document.createElementNS('http://www.w3.org/2000/svg','svg');hl.setAttribute('class','hlsvg');hl.setAttribute('viewBox','0 0 '+vp1.width+' '+vp1.height);hl.setAttribute('preserveAspectRatio','none');P.div.insertBefore(hl,tl);P.hl=hl;
   drawAnn(n);drawSearch(n);
  });
 }).catch(function(e){if(e&&e.name==='RenderingCancelledException')return;P.state=0;});
}
function updatePageNo(){
 var mid=wrap.scrollTop+wrap.clientHeight/3,best=0;
 for(var i=0;i<pages.length;i++){var t=pages[i].div.offsetTop;if(t<=mid)best=i;else break;}
 if(best!==lastNo){lastNo=best;post('page',best+1);}
}
var lastNo=-1;
wrap.addEventListener('scroll',function(){updatePageNo();},{passive:true});

// ----------------------------------------------------------------- zoom
var pinch=null,lastTap=0;
function distOf(t){var dx=t[0].clientX-t[1].clientX,dy=t[0].clientY-t[1].clientY;return Math.sqrt(dx*dx+dy*dy);}
wrap.addEventListener('touchstart',function(e){
 if(e.touches.length===2){
  cancelStroke();
  var r=wrap.getBoundingClientRect();
  pinch={d0:distOf(e.touches),k:1,cx:(e.touches[0].clientX+e.touches[1].clientX)/2-r.left,cy:(e.touches[0].clientY+e.touches[1].clientY)/2-r.top,z0:zoom,sx:wrap.scrollLeft,sy:wrap.scrollTop,w0:pagesEl.offsetWidth,h0:pagesEl.offsetHeight};
 }
},{passive:true});
wrap.addEventListener('touchmove',function(e){
 if(pinch&&e.touches.length===2){
  e.preventDefault();
  var k=distOf(e.touches)/pinch.d0;
  k=Math.max(1/pinch.z0*0.5,Math.min(6/pinch.z0,k));
  pinch.k=k;
  pagesEl.style.transformOrigin=(pinch.sx+pinch.cx)+'px '+(pinch.sy+pinch.cy)+'px';
  pagesEl.style.transform='scale('+k+')';
 }
},{passive:false});
function endPinch(){
 if(!pinch)return;
 var p=pinch;pinch=null;
 pagesEl.style.transform='';pagesEl.style.transformOrigin='';
 setZoom(p.z0*p.k,p.cx,p.cy);
}
wrap.addEventListener('touchend',function(e){
 if(pinch&&e.touches.length<2)endPinch();
 else if(!pinch&&e.touches.length===0&&tool==='view'&&e.changedTouches.length===1){
  var now=Date.now(),t=e.changedTouches[0];
  if(now-lastTap<300&&Math.abs(t.clientX-(window.__lt||0))<30){
   var r=wrap.getBoundingClientRect();setZoom(zoom>1.3?1:2.5,t.clientX-r.left,t.clientY-r.top);lastTap=0;
  }else{lastTap=now;window.__lt=t.clientX;}
 }
},{passive:true});
wrap.addEventListener('touchcancel',function(){if(pinch)endPinch();},{passive:true});
function setZoom(z,cx,cy){
 z=Math.max(0.5,Math.min(6,z));
 if(cx===undefined){cx=wrap.clientWidth/2;cy=wrap.clientHeight/2;}
 var w0=pagesEl.offsetWidth,h0=pagesEl.offsetHeight,sx=wrap.scrollLeft+cx,sy=wrap.scrollTop+cy;
 zoom=z;
 pages.forEach(function(P){release(P.n);});
 layoutPages();
 var w1=pagesEl.offsetWidth,h1=pagesEl.offsetHeight;
 wrap.scrollLeft=sx/w0*w1-cx;wrap.scrollTop=sy/h0*h1-cy;
 post('zoom',Math.round(zoom*100));
 // ko'rinadiganlarni qayta chizish
 if(io){io.disconnect();observe();}
}
window.zoomBy=function(f){setZoom(zoom*f);};
window.zoomFit=function(){setZoom(1);};
window.goPage=function(n){n=Math.max(1,Math.min(pageCount,n));var P=pages[n-1];if(P)wrap.scrollTop=P.div.offsetTop-PAD;};
window.setNight=function(on){night=!!on;document.body.classList.toggle('night',night);};
window.addEventListener('resize',function(){setZoom(zoom);});

// ----------------------------------------------------------------- mundarija
function loadOutline(){
 pdf.getOutline().then(function(ol){
  if(!ol||!ol.length){post('outline','[]');return;}
  var out=[];
  function walk(items,lvl){
   var chain=Promise.resolve();
   items.forEach(function(it){
    chain=chain.then(function(){
     var dest=it.dest;
     var p=typeof dest==='string'?pdf.getDestination(dest):Promise.resolve(dest);
     return p.then(function(d){
      if(!d||!d[0])return null;
      return (typeof d[0]==='object'?pdf.getPageIndex(d[0]):Promise.resolve(d[0]));
     }).then(function(pi){
      out.push({t:it.title,p:pi===null||pi===undefined?-1:pi+1,l:lvl});
      if(it.items&&it.items.length)return walk(it.items,lvl+1);
     }).catch(function(){});
    });
   });
   return chain;
  }
  walk(ol,0).then(function(){post('outline',JSON.stringify(out.slice(0,400)));});
 }).catch(function(){post('outline','[]');});
}

// ----------------------------------------------------------------- izohlar
var NS='http://www.w3.org/2000/svg';
function svgEl(n,a){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);return e;}
function pushAnn(n,a){
 if(!annots[n])annots[n]=[];
 undoA.push(JSON.stringify(annots));if(undoA.length>60)undoA.shift();redoA=[];
 a.id=Date.now()+Math.random();annots[n].push(a);drawAnn(n);markDirty();post('annots',String(countAnn()));
}
function countAnn(){var c=0;for(var k in annots)c+=annots[k].length;return c;}
window.annUndo=function(){if(!undoA.length)return;redoA.push(JSON.stringify(annots));annots=JSON.parse(undoA.pop());redrawAll();post('annots',String(countAnn()));};
window.annRedo=function(){if(!redoA.length)return;undoA.push(JSON.stringify(annots));annots=JSON.parse(redoA.pop());redrawAll();post('annots',String(countAnn()));};
function redrawAll(){pages.forEach(function(P){if(P.state===2)drawAnn(P.n);});}
function drawAnn(n){
 var P=pages[n];if(!P||!P.ann)return;
 var svg=P.ann;svg.innerHTML='';
 (annots[n]||[]).forEach(function(a,i){
  var g=svgEl('g',{'data-ai':i});
  if(a.t==='hl'||a.t==='ul'||a.t==='st'){
   a.r.forEach(function(r){
    if(a.t==='hl')g.appendChild(svgEl('rect',{x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1],fill:a.c,'fill-opacity':0.4,style:'mix-blend-mode:multiply'}));
    else{var yy=a.t==='ul'?r[3]-0.5:(r[1]+r[3])/2;g.appendChild(svgEl('line',{x1:r[0],x2:r[2],y1:yy,y2:yy,stroke:a.c,'stroke-width':1.2}));}
   });
  }else if(a.t==='pen'){
   g.appendChild(svgEl('polyline',{points:a.p.map(function(q){return q[0]+','+q[1];}).join(' '),fill:'none',stroke:a.c,'stroke-width':a.w,'stroke-linecap':'round','stroke-linejoin':'round'}));
  }else if(a.t==='rect'){
   g.appendChild(svgEl('rect',{x:Math.min(a.b[0],a.b[2]),y:Math.min(a.b[1],a.b[3]),width:Math.abs(a.b[2]-a.b[0]),height:Math.abs(a.b[3]-a.b[1]),fill:'none',stroke:a.c,'stroke-width':a.w}));
  }else if(a.t==='oval'){
   g.appendChild(svgEl('ellipse',{cx:(a.b[0]+a.b[2])/2,cy:(a.b[1]+a.b[3])/2,rx:Math.abs(a.b[2]-a.b[0])/2,ry:Math.abs(a.b[3]-a.b[1])/2,fill:'none',stroke:a.c,'stroke-width':a.w}));
  }else if(a.t==='line'||a.t==='arrow'){
   g.appendChild(svgEl('line',{x1:a.b[0],y1:a.b[1],x2:a.b[2],y2:a.b[3],stroke:a.c,'stroke-width':a.w,'stroke-linecap':'round'}));
   if(a.t==='arrow'){var h=arrowHead(a);g.appendChild(svgEl('polyline',{points:h.map(function(q){return q[0]+','+q[1];}).join(' '),fill:'none',stroke:a.c,'stroke-width':a.w,'stroke-linecap':'round','stroke-linejoin':'round'}));}
  }else if(a.t==='text'){
   var t=svgEl('text',{x:a.b[0],y:a.b[1],fill:a.c,'font-size':a.fs,'font-family':'Liberation Sans,Arial,sans-serif'});
   String(a.s).split('\n').forEach(function(ln,k){var ts=svgEl('tspan',{x:a.b[0],dy:k?a.fs*1.2:a.fs*0.9});ts.textContent=ln;t.appendChild(ts);});
   g.appendChild(t);
  }else if(a.t==='img'){
   g.appendChild(svgEl('image',{x:Math.min(a.b[0],a.b[2]),y:Math.min(a.b[1],a.b[3]),width:Math.abs(a.b[2]-a.b[0]),height:Math.abs(a.b[3]-a.b[1]),href:a.d,preserveAspectRatio:'none'}));
  }
  svg.appendChild(g);
 });
}
function arrowHead(a){
 var dx=a.b[2]-a.b[0],dy=a.b[3]-a.b[1],l=Math.sqrt(dx*dx+dy*dy)||1,ux=dx/l,uy=dy/l,s=Math.max(8,a.w*4);
 return [[a.b[2]-ux*s+uy*s*0.5,a.b[3]-uy*s-ux*s*0.5],[a.b[2],a.b[3]],[a.b[2]-ux*s-uy*s*0.5,a.b[3]-uy*s+ux*s*0.5]];
}
window.setTool=function(t){
 cancelStroke();tool=t;
 document.body.setAttribute('data-tool',t);
 var drawing=(t==='pen'||t==='rect'||t==='oval'||t==='line'||t==='arrow'||t==='text'||t==='eraser'||t==='move');
 pagesEl.classList.toggle('drawing',drawing);
 pagesEl.classList.toggle('textsel',t==='hl'||t==='ul'||t==='st');
 post('tool',t);
};
window.setColor=function(c){color=c;};
window.setWidth=function(w){width=w;};
window.setFont=function(s){fsize=s;};

// koordinatalar: ekran -> sahifa (pt, burilgan sahifa kadri)
function toPage(P,e){var r=P.div.getBoundingClientRect(),k=r.width/P.w;return [(e.clientX-r.left)/k,(e.clientY-r.top)/k];}
function pageAt(e){var el=document.elementFromPoint(e.clientX,e.clientY);var pg=el&&el.closest?el.closest('.pg'):null;return pg?pages[+pg.getAttribute('data-n')]:null;}
var stroke=null;
function cancelStroke(){if(stroke&&stroke.el&&stroke.el.parentNode)stroke.el.parentNode.removeChild(stroke.el);stroke=null;}
pagesEl.addEventListener('pointerdown',function(e){
 if(pinch||e.pointerType==='touch'&&!e.isPrimary)return;
 var drawingTools={pen:1,rect:1,oval:1,line:1,arrow:1};
 var P=pageAt(e);if(!P||!P.ann)return;
 if(drawingTools[tool]){
  var q=toPage(P,e);
  stroke={P:P,t:tool,pts:[q],start:q,id:e.pointerId};
  var el;
  if(tool==='pen')el=svgEl('polyline',{fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
  else if(tool==='rect')el=svgEl('rect',{fill:'none',stroke:color,'stroke-width':width});
  else if(tool==='oval')el=svgEl('ellipse',{fill:'none',stroke:color,'stroke-width':width});
  else el=svgEl('line',{stroke:color,'stroke-width':width,'stroke-linecap':'round'});
  P.ann.appendChild(el);stroke.el=el;
  try{pagesEl.setPointerCapture(e.pointerId);}catch(_){}
  e.preventDefault();return;
 }
 if(tool==='text'){
  var q2=toPage(P,e);e.preventDefault();askText(P,q2,null);return;
 }
 if(tool==='eraser'){
  var g=e.target.closest?e.target.closest('[data-ai]'):null;
  if(g&&P.ann.contains(g)){
   var ai=+g.getAttribute('data-ai');undoA.push(JSON.stringify(annots));redoA=[];annots[P.n].splice(ai,1);drawAnn(P.n);markDirty();post('annots',String(countAnn()));
  }
  e.preventDefault();return;
 }
 if(tool==='move'){
  var g2=e.target.closest?e.target.closest('[data-ai]'):null;
  if(g2&&P.ann.contains(g2)){
   var a=annots[P.n][+g2.getAttribute('data-ai')];
   stroke={P:P,t:'move',a:a,last:toPage(P,e),g:g2,moved:false,start:toPage(P,e)};
   try{pagesEl.setPointerCapture(e.pointerId);}catch(_){}
   e.preventDefault();
  }
  return;
 }
 if(tool==='hl'||tool==='ul'||tool==='st'){
  var rg=caretAt(e.clientX,e.clientY);
  if(rg){stroke={P:P,t:'sel',r0:rg,layer:P.hl};}
 }
},true);
pagesEl.addEventListener('pointermove',function(e){
 if(!stroke)return;
 if(stroke.t==='sel'){
  var rg=caretAt(e.clientX,e.clientY);if(!rg)return;
  stroke.r1=rg;showSel(stroke);e.preventDefault();return;
 }
 var P=stroke.P,q=toPage(P,e);
 if(stroke.t==='move'){
  var dx=q[0]-stroke.last[0],dy=q[1]-stroke.last[1];
  if(!stroke.moved&&Math.abs(q[0]-stroke.start[0])+Math.abs(q[1]-stroke.start[1])<3)return;
  stroke.moved=true;stroke.last=q;shiftAnn(stroke.a,dx,dy);drawAnn(P.n);e.preventDefault();return;
 }
 e.preventDefault();stroke.last=q;
 if(stroke.t==='pen'){var l=stroke.pts[stroke.pts.length-1];if(Math.abs(q[0]-l[0])+Math.abs(q[1]-l[1])>0.6){stroke.pts.push(q);stroke.el.setAttribute('points',stroke.pts.map(function(p){return p[0]+','+p[1];}).join(' '));}}
 else if(stroke.t==='rect'){var s=stroke.start;stroke.el.setAttribute('x',Math.min(s[0],q[0]));stroke.el.setAttribute('y',Math.min(s[1],q[1]));stroke.el.setAttribute('width',Math.abs(q[0]-s[0]));stroke.el.setAttribute('height',Math.abs(q[1]-s[1]));}
 else if(stroke.t==='oval'){var s2=stroke.start;stroke.el.setAttribute('cx',(s2[0]+q[0])/2);stroke.el.setAttribute('cy',(s2[1]+q[1])/2);stroke.el.setAttribute('rx',Math.abs(q[0]-s2[0])/2);stroke.el.setAttribute('ry',Math.abs(q[1]-s2[1])/2);}
 else{var s3=stroke.start;stroke.el.setAttribute('x1',s3[0]);stroke.el.setAttribute('y1',s3[1]);stroke.el.setAttribute('x2',q[0]);stroke.el.setAttribute('y2',q[1]);stroke.last=q;}
},true);
function shiftAnn(a,dx,dy){
 if(a.p)a.p=a.p.map(function(q){return [q[0]+dx,q[1]+dy];});
 if(a.b){a.b=a.b.map(function(v,i){return v+(i%2?dy:dx);});}
 if(a.r)a.r=a.r.map(function(r){return [r[0]+dx,r[1]+dy,r[2]+dx,r[3]+dy];});
}
function endStroke(e){
 if(!stroke)return;
 var s=stroke;stroke=null;
 if(s.t==='sel'){
  if(s.layer)s.layer.querySelectorAll('.tmp').forEach(function(n){n.remove();});
  if(s.rects&&s.rects.length)pushAnn(s.P.n,{t:tool,c:color,r:s.rects});
  try{window.getSelection().removeAllRanges();}catch(_){}
  return;
 }
 if(s.t==='move'){if(s.moved){markDirty();undoA.push(JSON.stringify(annots));}else if(s.a.t==='text')askText(s.P,null,s.a);return;}
 if(s.el&&s.el.parentNode)s.el.parentNode.removeChild(s.el);
 var P=s.P,q=s.last||s.pts[s.pts.length-1];
 if(s.t==='pen'){var pts=s.pts;if(pts.length<2)pts=[pts[0],[pts[0][0]+0.1,pts[0][1]+0.1]];pushAnn(P.n,{t:'pen',c:color,w:width,p:simplify(pts,0.4)});}
 else{
  var b=[s.start[0],s.start[1],q[0],q[1]];
  if(Math.abs(b[2]-b[0])+Math.abs(b[3]-b[1])<3)return;
  pushAnn(P.n,{t:s.t,c:color,w:width,b:b});
 }
}
pagesEl.addEventListener('pointerup',endStroke,true);
pagesEl.addEventListener('pointercancel',function(){cancelStroke();},true);
function simplify(pts,tol){
 if(pts.length<3)return pts;
 var keep=[0],last=0;
 for(var i=1;i<pts.length;i++){var dx=pts[i][0]-pts[last][0],dy=pts[i][1]-pts[last][1];if(dx*dx+dy*dy>tol*tol||i===pts.length-1){keep.push(i);last=i;}}
 return keep.map(function(i){return pts[i];});
}
// matn tanlash orqali belgilash
function caretAt(x,y){
 var r=null;
 if(document.caretRangeFromPoint)r=document.caretRangeFromPoint(x,y);
 else if(document.caretPositionFromPoint){var p=document.caretPositionFromPoint(x,y);if(p){r=document.createRange();r.setStart(p.offsetNode,p.offset);}}
 if(!r)return null;
 var n=r.startContainer;var tl=n.nodeType===1?n.closest&&n.closest('.textLayer'):(n.parentNode&&n.parentNode.closest&&n.parentNode.closest('.textLayer'));
 return tl?r:null;
}
function showSel(s){
 var a=s.r0,b=s.r1;if(!b)return;
 var rg=document.createRange();
 var cmp=a.startContainer===b.startContainer?a.startOffset-b.startOffset:(a.startContainer.compareDocumentPosition(b.startContainer)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 try{
  if(cmp<=0){rg.setStart(a.startContainer,a.startOffset);rg.setEnd(b.startContainer,b.startOffset);}
  else{rg.setStart(b.startContainer,b.startOffset);rg.setEnd(a.startContainer,a.startOffset);}
 }catch(_){return;}
 // sahifaga bog'lash
 var P=s.P,pr=P.div.getBoundingClientRect(),k=pr.width/P.w,rects=[];
 var cr=rg.getClientRects();
 for(var i=0;i<cr.length;i++){
  var c=cr[i];if(c.width<1||c.height<1)continue;
  var x1=(c.left-pr.left)/k,y1=(c.top-pr.top)/k,x2=(c.right-pr.left)/k,y2=(c.bottom-pr.top)/k;
  if(x2<0||y2<0||x1>P.w||y1>P.h)continue;
  rects.push([Math.max(0,x1),Math.max(0,y1),Math.min(P.w,x2),Math.min(P.h,y2)]);
 }
 // takrorlarni olib tashlash
 var out=[];rects.forEach(function(r){if(!out.some(function(o){return Math.abs(o[0]-r[0])<0.5&&Math.abs(o[1]-r[1])<0.5&&Math.abs(o[2]-r[2])<0.5&&Math.abs(o[3]-r[3])<0.5;}))out.push(r);});
 s.rects=out;
 var lay=P.hl;lay.querySelectorAll('.tmp').forEach(function(n){n.remove();});
 out.forEach(function(r){var e=svgEl('rect',{'class':'tmp',x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1],fill:tool==='hl'?color:'#1a73e8','fill-opacity':0.35});lay.appendChild(e);});
}
// matn kiritish oynasi
function askText(P,q,a){
 var box=$('tbox'),ta=$('tarea');
 box.style.display='flex';ta.value=a?a.s:'';ta.focus();
 box._ok=function(){
  var v=ta.value;box.style.display='none';if(!v.trim())return;
  if(a){undoA.push(JSON.stringify(annots));a.s=v;drawAnn(P.n);markDirty();}
  else pushAnn(P.n,{t:'text',c:color,fs:fsize,s:v,b:[q[0],q[1]]});
 };
}
$('tok').addEventListener('click',function(){$('tbox')._ok&&$('tbox')._ok();});
$('tcancel').addEventListener('click',function(){$('tbox').style.display='none';});

// rasm / imzo
window.addImage=function(dataUrl,iw,ih){
 var P=pages[Math.max(0,lastNo)];if(!P)return;
 var w=Math.min(P.w*0.4,iw),h=w*ih/iw;
 pushAnn(P.n,{t:'img',d:dataUrl,b:[(P.w-w)/2,(P.h-h)/2,(P.w+w)/2,(P.h+h)/2]});
 setTool('move');
};
var sigCv=$('sigcv'),sctx=sigCv.getContext('2d'),sdown=false;
window.openSignature=function(){
 var sv=null;try{sv=localStorage.getItem('sig');}catch(e){}
 $('sigbox').style.display='flex';sigCv.width=600;sigCv.height=260;sctx.clearRect(0,0,600,260);
 $('sigsaved').style.display=sv?'inline-block':'none';
};
function sp(e){var r=sigCv.getBoundingClientRect();return [(e.clientX-r.left)*sigCv.width/r.width,(e.clientY-r.top)*sigCv.height/r.height];}
sigCv.addEventListener('pointerdown',function(e){sdown=true;var p=sp(e);sctx.beginPath();sctx.moveTo(p[0],p[1]);sctx.lineWidth=5;sctx.lineCap='round';sctx.lineJoin='round';sctx.strokeStyle='#0a1f6e';sigCv.setPointerCapture(e.pointerId);e.preventDefault();});
sigCv.addEventListener('pointermove',function(e){if(!sdown)return;var p=sp(e);sctx.lineTo(p[0],p[1]);sctx.stroke();e.preventDefault();});
sigCv.addEventListener('pointerup',function(){sdown=false;});
$('sigclear').addEventListener('click',function(){sctx.clearRect(0,0,600,260);});
$('sigcancel').addEventListener('click',function(){$('sigbox').style.display='none';});
$('sigsaved').addEventListener('click',function(){var sv=null;try{sv=localStorage.getItem('sig');}catch(e){}if(sv){$('sigbox').style.display='none';addImage(sv,600,260);}});
$('sigok').addEventListener('click',function(){
 var d=sctx.getImageData(0,0,600,260).data,x0=600,y0=260,x1=0,y1=0;
 for(var y=0;y<260;y++)for(var x=0;x<600;x++){if(d[(y*600+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
 $('sigbox').style.display='none';if(x1<=x0)return;
 var c=document.createElement('canvas');c.width=x1-x0+10;c.height=y1-y0+10;c.getContext('2d').drawImage(sigCv,x0-5,y0-5,c.width,c.height,0,0,c.width,c.height);
 var u=c.toDataURL('image/png');try{localStorage.setItem('sig',u);}catch(e){}
 addImage(u,c.width,c.height);
});

// ----------------------------------------------------------------- qidiruv
var texts={},hits=[],hitCur=-1,lastQ='',searchGen=0;
function pageText(n){
 if(texts[n])return Promise.resolve(texts[n]);
 var P=pages[n];
 return getPageObj(P).then(function(pg){return pg.getTextContent();}).then(function(tc){
  var s='',starts=[],items=[];
  tc.items.forEach(function(it){
   if(it.str===undefined)return;
   starts.push(s.length);items.push(it);s+=it.str;if(it.hasEOL)s+=' ';
  });
  return texts[n]={s:s,low:s.toLowerCase(),starts:starts,items:items};
 });
}
function itemPoly(P,it,f0,f1){
 var vp=P.vp,tx=L.Util.transform(vp.transform,it.transform);
 var w=it.width*vp.scale,hh=Math.hypot(tx[2],tx[3])||1,dl=Math.hypot(tx[0],tx[1])||1,dx=tx[0]/dl,dy=tx[1]/dl,ux=tx[2]/hh,uy=tx[3]/hh;
 var ox=tx[4]+dx*w*f0,oy=tx[5]+dy*w*f0,ex=tx[4]+dx*w*f1,ey=tx[5]+dy*w*f1;
 return [[ox-ux*hh*0.2,oy-uy*hh*0.2],[ex-ux*hh*0.2,ey-uy*hh*0.2],[ex+ux*hh*0.9,ey+uy*hh*0.9],[ox+ux*hh*0.9,oy+uy*hh*0.9]];
}
window.search=function(q){
 lastQ=q;hits=[];hitCur=-1;var gen=++searchGen;
 pages.forEach(function(P){if(P.hl)P.hl.querySelectorAll('.sh').forEach(function(n){n.remove();});});
 if(!q){post('search',JSON.stringify({n:0,cur:0,done:true}));return;}
 var ql=q.toLowerCase(),n=0;
 function step(){
  if(gen!==searchGen)return;
  if(n>=pageCount){post('search',JSON.stringify({n:hits.length,cur:hits.length?1:0,done:true}));if(hits.length&&hitCur<0)gotoHit(0);return;}
  pageText(n).then(function(T){
   var from=0,idx;
   while((idx=T.low.indexOf(ql,from))>=0){hits.push({p:n,s:idx,e:idx+ql.length});from=idx+Math.max(1,ql.length);}
   n++;
   if(n%10===0||n>=pageCount)post('search',JSON.stringify({n:hits.length,cur:Math.max(hitCur+1,hits.length?1:0),done:false}));
   if(hits.length&&hitCur<0&&n>0)gotoHit(0);
   setTimeout(step,0);
  });
 }
 step();
};
function hitPolys(h){
 var T=texts[h.p],P=pages[h.p],out=[];
 for(var i=0;i<T.items.length;i++){
  var it=T.items[i],s0=T.starts[i],s1=s0+it.str.length;
  if(s1<=h.s||s0>=h.e)continue;
  var a=Math.max(h.s,s0)-s0,b=Math.min(h.e,s1)-s0,len=Math.max(1,it.str.length);
  out.push(itemPoly(P,it,a/len,b/len));
 }
 return out;
}
function drawSearch(n){
 var P=pages[n];if(!P||!P.hl)return;
 P.hl.querySelectorAll('.sh').forEach(function(x){x.remove();});
 hits.forEach(function(h,hi){
  if(h.p!==n)return;
  hitPolys(h).forEach(function(poly){P.hl.appendChild(svgEl('polygon',{'class':'sh'+(hi===hitCur?' cur':''),points:poly.map(function(q){return q[0]+','+q[1];}).join(' ')}));});
 });
}
function gotoHit(i){
 if(!hits.length)return;
 var old=hitCur;hitCur=(i+hits.length)%hits.length;
 var h=hits[hitCur];
 if(old>=0&&hits[old])drawSearch(hits[old].p);
 var P=pages[h.p],poly=hitPolys(h)[0];
 var y=P.div.offsetTop+(poly?poly[3][1]*P.css.k:0)-wrap.clientHeight/3;
 var x=poly?poly[0][0]*P.css.k-wrap.clientWidth/3:0;
 wrap.scrollTop=Math.max(0,y);if(zoom>1)wrap.scrollLeft=Math.max(0,x);
 setTimeout(function(){queue(h.p);drawSearch(h.p);},150);
 post('search',JSON.stringify({n:hits.length,cur:hitCur+1,done:true}));
}
window.searchNext=function(){gotoHit(hitCur+1);};
window.searchPrev=function(){gotoHit(hitCur-1);};
window.searchClear=function(){window.search('');};

// ----------------------------------------------------------------- saqlash (pdf-lib)
function hex2rgb(h){h=h.replace('#','');return PL.rgb(parseInt(h.substr(0,2),16)/255,parseInt(h.substr(2,2),16)/255,parseInt(h.substr(4,2),16)/255);}
var fontCache={};
function getFont(doc,bold){
 var key=bold?'b':'r';
 if(!window.fontkit)return Promise.resolve(null);
 return fetch('/fonts/LiberationSans-'+(bold?'Bold':'Regular')+'.ttf').then(function(r){return r.arrayBuffer();}).then(function(b){
  doc.registerFontkit(window.fontkit);return doc.embedFont(new Uint8Array(b),{subset:true});
 }).catch(function(){return null;});
}
function textToPng(s,fs,color){
 var sc=4,c=document.createElement('canvas'),x=c.getContext('2d'),lines=String(s).split('\n');
 x.font=(fs*sc)+'px "Liberation Sans",Arial,sans-serif';
 var w=0;lines.forEach(function(l){w=Math.max(w,x.measureText(l).width);});
 c.width=Math.ceil(w+4);c.height=Math.ceil(lines.length*fs*sc*1.2+4);
 x=c.getContext('2d');x.font=(fs*sc)+'px "Liberation Sans",Arial,sans-serif';x.fillStyle=color;x.textBaseline='top';
 lines.forEach(function(l,i){x.fillText(l,2,2+i*fs*sc*1.2);});
 return {url:c.toDataURL('image/png'),w:c.width/sc,h:c.height/sc};
}
function applyAnnots(doc){
 var ns=Object.keys(annots).filter(function(k){return annots[k].length;});
 if(!ns.length)return Promise.resolve(false);
 var chain=Promise.resolve(),font=null;
 chain=chain.then(function(){return getFont(doc,false);}).then(function(f){font=f;});
 ns.forEach(function(k){chain=chain.then(function(){return drawPage(doc,+k,font);});});
 return chain.then(function(){return true;});
}
function drawPage(doc,n,font){
 var pg=doc.getPage(n),P=pages[n],vp=P.vp,rot=((vp.rotation%360)+360)%360;
 function U(x,y){var p=vp.convertToPdfPoint(x,y);return {x:p[0],y:p[1]};}
 var chain=Promise.resolve();
 annots[n].forEach(function(a){
  chain=chain.then(function(){
   var col=hex2rgb(a.c||'#000000');
   if(a.t==='hl'){
    a.r.forEach(function(r){var p0=U(r[0],r[1]),p1=U(r[2],r[3]);pg.drawRectangle({x:Math.min(p0.x,p1.x),y:Math.min(p0.y,p1.y),width:Math.abs(p1.x-p0.x),height:Math.abs(p1.y-p0.y),color:col,opacity:0.4,borderWidth:0,blendMode:PL.BlendMode.Multiply});});
   }else if(a.t==='ul'||a.t==='st'){
    a.r.forEach(function(r){var yy=a.t==='ul'?r[3]-0.5:(r[1]+r[3])/2;pg.drawLine({start:U(r[0],yy),end:U(r[2],yy),thickness:1.2,color:col});});
   }else if(a.t==='pen'){
    for(var i=1;i<a.p.length;i++)pg.drawLine({start:U(a.p[i-1][0],a.p[i-1][1]),end:U(a.p[i][0],a.p[i][1]),thickness:a.w,color:col,lineCap:PL.LineCapStyle.Round});
   }else if(a.t==='line'||a.t==='arrow'){
    pg.drawLine({start:U(a.b[0],a.b[1]),end:U(a.b[2],a.b[3]),thickness:a.w,color:col,lineCap:PL.LineCapStyle.Round});
    if(a.t==='arrow'){var h=arrowHead(a);pg.drawLine({start:U(h[0][0],h[0][1]),end:U(h[1][0],h[1][1]),thickness:a.w,color:col,lineCap:PL.LineCapStyle.Round});pg.drawLine({start:U(h[1][0],h[1][1]),end:U(h[2][0],h[2][1]),thickness:a.w,color:col,lineCap:PL.LineCapStyle.Round});}
   }else if(a.t==='rect'||a.t==='oval'){
    var x0=Math.min(a.b[0],a.b[2]),y0=Math.min(a.b[1],a.b[3]),x1=Math.max(a.b[0],a.b[2]),y1=Math.max(a.b[1],a.b[3]),poly=[];
    if(a.t==='rect')poly=[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
    else{var cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)/2,ry=(y1-y0)/2;for(var j=0;j<=64;j++){var t=j/64*Math.PI*2;poly.push([cx+rx*Math.cos(t),cy+ry*Math.sin(t)]);}}
    for(var m=1;m<poly.length;m++)pg.drawLine({start:U(poly[m-1][0],poly[m-1][1]),end:U(poly[m][0],poly[m][1]),thickness:a.w,color:col,lineCap:PL.LineCapStyle.Round});
   }else if(a.t==='text'){
    if(font){
     String(a.s).split('\n').forEach(function(ln,i){
      var p=U(a.b[0],a.b[1]+a.fs*0.9+i*a.fs*1.2);
      pg.drawText(ln,{x:p.x,y:p.y,size:a.fs,font:font,color:col,rotate:PL.degrees(rot)});
     });
    }else{
     var im=textToPng(a.s,a.fs,a.c);
     return embedImg(doc,im.url).then(function(img){
      var p0=U(a.b[0],a.b[1]),p1=U(a.b[0]+im.w,a.b[1]+im.h);
      var bx=Math.min(p0.x,p1.x),by=Math.min(p0.y,p1.y),bw=Math.abs(p1.x-p0.x),bh=Math.abs(p1.y-p0.y);
      if(rot===0)pg.drawImage(img,{x:bx,y:by,width:im.w,height:im.h});
      else pg.drawImage(img,{x:p0.x,y:p0.y,width:im.w,height:im.h,rotate:PL.degrees(rot)});
     });
    }
   }else if(a.t==='img'){
    return embedImg(doc,a.d).then(function(img){
     var x0=Math.min(a.b[0],a.b[2]),y0=Math.min(a.b[1],a.b[3]),x1=Math.max(a.b[0],a.b[2]),y1=Math.max(a.b[1],a.b[3]);
     var w=x1-x0,h=y1-y0;
     if(rot===0){var q0=U(x0,y1);pg.drawImage(img,{x:q0.x,y:q0.y,width:w,height:h});}
     else{var o=U(x0,y1);var ang=rot;pg.drawImage(img,{x:o.x,y:o.y,width:w,height:h,rotate:PL.degrees(ang)});}
    });
   }
  });
 });
 return chain;
}
function embedImg(doc,url){
 var b64=url.substring(url.indexOf(',')+1),bin=atob(b64),u=new Uint8Array(bin.length);
 for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
 return /^data:image\/png/.test(url)?doc.embedPng(u):doc.embedJpg(u);
}
function loadLib(bytes){return PL.PDFDocument.load(bytes,{ignoreEncryption:false,updateMetadata:false});}
function flattenToCur(){
 return loadBytes().then(function(b){
  if(!countAnn())return cur;
  return loadLib(b).then(function(doc){return applyAnnots(doc).then(function(){return doc.save();});}).then(function(out){
   cur=new Uint8Array(out);annots={};undoA=[];redoA=[];post('annots','0');return cur;
  });
 });
}
function b64of(u8){var s='',CH=0x8000;for(var i=0;i<u8.length;i+=CH)s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));return btoa(s);}
window.exportPdf=function(mode){
 post('busy','1');
 flattenToCur().then(function(b){post('pdf',JSON.stringify({mode:mode,b64:b64of(b)}));post('busy','0');if(mode==='save'){dirty=false;}})
 .catch(function(e){post('busy','0');err('Saqlashda xatolik: '+(e&&e.message||e));});
};
window.isDirtyDoc=function(){return dirty;};

// ----------------------------------------------------------------- sahifalar bilan ishlash
var gsel={},gmode=false;
function reloadFrom(bytes,keepScroll){
 cur=bytes;
 return openDoc(bytes,keepScroll).then(function(){if(gmode)buildGrid();});
}
function pageOp(fn,desc){
 post('busy','1');
 return flattenToCur().then(function(b){
  pageUndo.push(b);if(pageUndo.length>6)pageUndo.shift();
  return loadLib(b);
 }).then(function(doc){return Promise.resolve(fn(doc)).then(function(){return doc.save();});})
 .then(function(out){gsel={};markDirty();return reloadFrom(new Uint8Array(out),true);})
 .then(function(){post('busy','0');post('selpages','0');})
 .catch(function(e){post('busy','0');err((desc||'Amal')+' bajarilmadi: '+(e&&e.message||e));});
}
function selList(){return Object.keys(gsel).filter(function(k){return gsel[k];}).map(Number).sort(function(a,b){return a-b;});}
function targets(){var s=selList();if(s.length)return s;return [Math.max(0,lastNo)];}
window.pgRotate=function(d){var t=targets();pageOp(function(doc){t.forEach(function(i){var p=doc.getPage(i),r=p.getRotation().angle;p.setRotation(PL.degrees(((r+d)%360+360)%360));});},'Aylantirish');};
window.pgDelete=function(){var t=targets();if(t.length>=pageCount){post('toast','Barcha sahifalarni o\'chirib bo\'lmaydi');return;}pageOp(function(doc){t.slice().reverse().forEach(function(i){doc.removePage(i);});},'O\'chirish');};
window.pgBlank=function(){var i=targets().slice(-1)[0];pageOp(function(doc){var p=doc.getPage(i),s=p.getSize();doc.insertPage(i+1,[s.width,s.height]);},'Bo\'sh sahifa');};
window.pgDup=function(){var t=targets();pageOp(function(doc){return doc.copyPages(doc,t).then(function(cp){var at=t[t.length-1]+1;cp.forEach(function(p,k){doc.insertPage(at+k,p);});});},'Nusxa');};
window.pgMove=function(dir){var t=targets();if(t.length!==1)return;var i=t[0],j=i+dir;if(j<0||j>=pageCount)return;gsel={};gsel[j]=true;pageOp(function(doc){var p=doc.getPage(i);doc.removePage(i);doc.insertPage(j,p);},'Ko\'chirish');};
window.pgExtract=function(){
 var t=targets();post('busy','1');
 flattenToCur().then(function(b){return loadLib(b);}).then(function(doc){return PL.PDFDocument.create().then(function(nd){return nd.copyPages(doc,t).then(function(cp){cp.forEach(function(p){nd.addPage(p);});return nd.save();});});})
 .then(function(out){post('busy','0');post('pdf',JSON.stringify({mode:'extract',b64:b64of(new Uint8Array(out))}));})
 .catch(function(e){post('busy','0');err('Ajratib bo\'lmadi: '+(e&&e.message||e));});
};
window.pgUndo=function(){if(!pageUndo.length)return;var b=pageUndo.pop();gsel={};reloadFrom(b,true);};
window.mergeUrls=function(urls){
 post('busy','1');
 var base=null;
 flattenToCur().then(function(b){base=b;return Promise.all(urls.map(function(u){return fetch(u).then(function(r){return r.arrayBuffer();});}));}).then(function(bufs){
  pageUndo.push(base);
  return loadLib(base).then(function(doc){
   var chain=Promise.resolve();
   bufs.forEach(function(bf){chain=chain.then(function(){return loadLib(new Uint8Array(bf)).then(function(o){return doc.copyPages(o,o.getPageIndices()).then(function(cp){cp.forEach(function(p){doc.addPage(p);});});});});});
   return chain.then(function(){return doc.save();});
  });
 }).then(function(out){markDirty();return reloadFrom(new Uint8Array(out),false);}).then(function(){post('busy','0');})
 .catch(function(e){post('busy','0');err('Birlashtirib bo\'lmadi: '+(e&&e.message||e));});
};
// miniatyura to'ri
var gio=null;
function buildGrid(){
 var h='';
 for(var i=0;i<pageCount;i++)h+='<div class="gc'+(gsel[i]?' on':'')+'" data-n="'+i+'"><canvas></canvas><span>'+(i+1)+'</span></div>';
 gridEl.innerHTML=h;
 if(gio)gio.disconnect();
 gio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&!e.target._done){e.target._done=1;thumb(+e.target.getAttribute('data-n'),e.target.firstElementChild);}});},{root:gridEl,rootMargin:'400px'});
 [].forEach.call(gridEl.children,function(c){gio.observe(c);});
}
function thumb(n,cv){
 var P=pages[n];getPageObj(P).then(function(pg){
  var vp1=pg.getViewport({scale:1}),sc=180/vp1.width*dpr,vp=pg.getViewport({scale:sc});
  cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);cv.style.aspectRatio=vp1.width+'/'+vp1.height;
  pg.render({canvas:cv,canvasContext:cv.getContext('2d'),viewport:vp,background:'#ffffff'});
 }).catch(function(){});
}
gridEl.addEventListener('click',function(e){
 var c=e.target.closest('.gc');if(!c)return;var n=+c.getAttribute('data-n');
 gsel[n]=!gsel[n];c.classList.toggle('on',!!gsel[n]);post('selpages',String(selList().length));
});
gridEl.addEventListener('dblclick',function(e){var c=e.target.closest('.gc');if(!c)return;window.pagesMode(false);goPage(+c.getAttribute('data-n')+1);});
window.pagesMode=function(on){
 gmode=!!on;gridEl.style.display=on?'grid':'none';wrap.style.display=on?'none':'block';
 if(on){buildGrid();}
 post('pmode',on?'1':'0');
};
window.gridSelectAll=function(all){gsel={};if(all)for(var i=0;i<pageCount;i++)gsel[i]=true;[].forEach.call(gridEl.children,function(c){c.classList.toggle('on',!!gsel[+c.getAttribute('data-n')]);});post('selpages',String(selList().length));};
window.setPassword=function(p){if(window.__passCb)window.__passCb(p);};
window.getPageCount=function(){return pageCount;};

if(window.pdfjsLib)init();else window.addEventListener('pdfjs-ready',init);
})();
