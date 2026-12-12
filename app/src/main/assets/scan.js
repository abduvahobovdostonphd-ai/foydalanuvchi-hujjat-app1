(function(){
'use strict';
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
var $=function(i){return document.getElementById(i);};
var pages=[],cur=-1,mode='crop',MAXSRC=2400,drag=null;
var stage=$('stage'),cv=$('cv'),ctx=cv.getContext('2d');
var view={x:0,y:0,s:1,w:0,h:0}; // rasm -> ekran
var prevCache=null;

// ---------------------------------------------------------- yordamchilar
function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
function busy(on,txt){$('busy').style.display=on?'flex':'none';if(txt)$('busy').textContent=txt;}
function raf(){return new Promise(function(r){setTimeout(r,16);});}
// ---------------------------------------------------------- hujjat chegarasini aniqlash
function detect(img){
 var W=img.width,H=img.height,sc=Math.min(1,360/Math.max(W,H)),w=Math.max(8,Math.round(W*sc)),h=Math.max(8,Math.round(H*sc));
 var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.drawImage(img,0,0,w,h);
 var d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h),i;
 for(i=0;i<w*h;i++)g[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];
 g=boxBlur(g,w,h,3);g=boxBlur(g,w,h,3);
 var best=null;
 [false,true].forEach(function(inv){
  var th=otsu(g);
  var m=new Uint8Array(w*h);
  for(i=0;i<w*h;i++)m[i]=((g[i]>th)!==inv)?1:0;
  m=close(m,w,h);
  var comp=largestComp(m,w,h);
  if(!comp)return;
  var frac=comp.n/(w*h);
  if(frac<0.12||frac>0.97)return;
  var q=quadFromPoints(comp.pts);if(!q)return;q=refineQuad(q,comp.pts)||q;
  var qa=polyArea(q),rect=comp.n/Math.max(1,qa);
  // chetga tegib turgan fon komponentasini rad etish
  var border=comp.border/(2*(w+h));
  var score=Math.min(1,rect)*Math.sqrt(frac)*(1-Math.min(0.6,border*2));
  if(!best||score>best.score)best={score:score,q:q};
 });
 var inset=function(){return [[W*0.06,H*0.06],[W*0.94,H*0.06],[W*0.94,H*0.94],[W*0.06,H*0.94]];};
 if(!best||best.score<0.25)return {q:inset(),found:false};
 return {q:best.q.map(function(p){return [p[0]/sc,p[1]/sc];}),found:true};
}
function boxBlur(a,w,h,r){
 var t=new Float32Array(w*h),o=new Float32Array(w*h),x,y,k;
 for(y=0;y<h;y++){var s=0,cnt=0;for(x=-r;x<=r;x++){if(x>=0&&x<w){s+=a[y*w+x];cnt++;}}
  for(x=0;x<w;x++){t[y*w+x]=s/cnt;var ax=x+r+1,rx=x-r;if(ax<w){s+=a[y*w+ax];cnt++;}if(rx>=0){s-=a[y*w+rx];cnt--;}}}
 for(x=0;x<w;x++){var s2=0,c2=0;for(y=-r;y<=r;y++){if(y>=0&&y<h){s2+=t[y*w+x];c2++;}}
  for(y=0;y<h;y++){o[y*w+x]=s2/c2;var ay=y+r+1,ry=y-r;if(ay<h){s2+=t[ay*w+x];c2++;}if(ry>=0){s2-=t[ry*w+x];c2--;}}}
 return o;
}
function otsu(g){
 var hist=new Array(256).fill(0),i,n=g.length;
 for(i=0;i<n;i++)hist[Math.max(0,Math.min(255,g[i]|0))]++;
 var sum=0;for(i=0;i<256;i++)sum+=i*hist[i];
 var sb=0,wb=0,mx=0,th=128;
 for(i=0;i<256;i++){wb+=hist[i];if(!wb)continue;var wf=n-wb;if(!wf)break;sb+=i*hist[i];var mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>mx){mx=v;th=i;}}
 return th;
}
function close(m,w,h){
 var a=new Uint8Array(w*h),b=new Uint8Array(w*h),x,y,dx,dy;
 for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){var v=0;for(dy=-1;dy<=1&&!v;dy++)for(dx=-1;dx<=1;dx++)if(m[(y+dy)*w+x+dx]){v=1;break;}a[y*w+x]=v;}
 for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){var u=1;for(dy=-1;dy<=1&&u;dy++)for(dx=-1;dx<=1;dx++)if(!a[(y+dy)*w+x+dx]){u=0;break;}b[y*w+x]=u;}
 // erode/dilate (open) kichik shovqin uchun
 return b;
}
function largestComp(m,w,h){
 var lab=new Int32Array(w*h),best=null,id=0,stack=[];
 for(var s=0;s<w*h;s++){
  if(!m[s]||lab[s])continue;
  id++;var pts=[],n=0,border=0;stack.length=0;stack.push(s);lab[s]=id;
  while(stack.length){
   var p=stack.pop(),px=p%w,py=(p-px)/w;n++;
   var edge=false;
   if(px>0&&m[p-1]){if(!lab[p-1]){lab[p-1]=id;stack.push(p-1);}}else edge=true;
   if(px<w-1&&m[p+1]){if(!lab[p+1]){lab[p+1]=id;stack.push(p+1);}}else edge=true;
   if(py>0&&m[p-w]){if(!lab[p-w]){lab[p-w]=id;stack.push(p-w);}}else edge=true;
   if(py<h-1&&m[p+w]){if(!lab[p+w]){lab[p+w]=id;stack.push(p+w);}}else edge=true;
   if(edge)pts.push([px,py]);
   if(px<=1||py<=1||px>=w-2||py>=h-2)border++;
  }
  if(!best||n>best.n)best={n:n,pts:pts,border:border};
 }
 return best;
}
function hull(P){
 P=P.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
 var cr=function(o,a,b){return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);},lo=[],up=[],i;
 for(i=0;i<P.length;i++){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],P[i])<=0)lo.pop();lo.push(P[i]);}
 for(i=P.length-1;i>=0;i--){while(up.length>=2&&cr(up[up.length-2],up[up.length-1],P[i])<=0)up.pop();up.push(P[i]);}
 lo.pop();up.pop();return lo.concat(up);
}
function polyArea(p){var a=0;for(var i=0;i<p.length;i++){var j=(i+1)%p.length;a+=p[i][0]*p[j][1]-p[j][0]*p[i][1];}return Math.abs(a)/2;}
function quadFromPoints(pts){
 if(pts.length<20)return null;
 var H=hull(pts);if(H.length<4)return null;
 while(H.length>4){
  var bi=0,ba=1e18;
  for(var i=0;i<H.length;i++){var a=H[(i+H.length-1)%H.length],b=H[i],c=H[(i+1)%H.length];var ar=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;if(ar<ba){ba=ar;bi=i;}}
  H.splice(bi,1);
 }
 return orderQuad(H);
}
function refineQuad(q,pts){
 var diag=Math.hypot(Math.max.apply(null,q.map(function(p){return p[0];}))-Math.min.apply(null,q.map(function(p){return p[0];})),Math.max.apply(null,q.map(function(p){return p[1];}))-Math.min.apply(null,q.map(function(p){return p[1];})));
 var tol=Math.max(3,diag*0.05),lines=[];
 for(var i=0;i<4;i++){
  var a=q[i],b=q[(i+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,sel=[];
  for(var k=0;k<pts.length;k++){
   var px=pts[k][0]-a[0],py=pts[k][1]-a[1],t=(px*ux+py*uy)/L,dd=Math.abs(-px*uy+py*ux);
   if(t>0.12&&t<0.88&&dd<tol)sel.push(pts[k]);
  }
  if(sel.length<8)return null;
  var mx=0,my=0;sel.forEach(function(p){mx+=p[0];my+=p[1];});mx/=sel.length;my/=sel.length;
  var sxx=0,sxy=0,syy=0;sel.forEach(function(p){var x=p[0]-mx,y=p[1]-my;sxx+=x*x;sxy+=x*y;syy+=y*y;});
  var th=0.5*Math.atan2(2*sxy,sxx-syy);lines.push([mx,my,Math.cos(th),Math.sin(th)]);
 }
 var out=[];
 for(var j=0;j<4;j++){
  var l1=lines[(j+3)%4],l2=lines[j],det=l1[2]*(-l2[3])-l1[3]*(-l2[2]);
  if(Math.abs(det)<1e-3)return null;
  var rx=l2[0]-l1[0],ry=l2[1]-l1[1],t=(rx*(-l2[3])-ry*(-l2[2]))/det;
  out.push([l1[0]+l1[2]*t,l1[1]+l1[3]*t]);
 }
 for(var m=0;m<4;m++)if(dist(out[m],q[m])>diag*0.2)return null;
 return out;
}
function orderQuad(q){
 var cx=0,cy=0;q.forEach(function(p){cx+=p[0];cy+=p[1];});cx/=4;cy/=4;
 q=q.slice().sort(function(a,b){return Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx);});
 // TL: min x+y
 var k=0,m=1e18;q.forEach(function(p,i){if(p[0]+p[1]<m){m=p[0]+p[1];k=i;}});
 return [q[k],q[(k+1)%4],q[(k+2)%4],q[(k+3)%4]].map(function(p){return [p[0],p[1]];});
}
// ---------------------------------------------------------- perspektiva
function solveH(src,dst){ // dst(u,v)->src(x,y): 8 noma'lum
 var A=[],b=[],i;
 for(i=0;i<4;i++){var u=dst[i][0],v=dst[i][1],x=src[i][0],y=src[i][1];
  A.push([u,v,1,0,0,0,-u*x,-v*x]);b.push(x);
  A.push([0,0,0,u,v,1,-u*y,-v*y]);b.push(y);}
 var n=8,M=A.map(function(r,i){return r.concat([b[i]]);});
 for(var c=0;c<n;c++){var p=c;for(var r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;var t=M[c];M[c]=M[p];M[p]=t;
  for(r=c+1;r<n;r++){var f=M[r][c]/M[c][c];for(var k=c;k<=n;k++)M[r][k]-=f*M[c][k];}}
 var x8=new Array(n);
 for(i=n-1;i>=0;i--){var s=M[i][n];for(var j=i+1;j<n;j++)s-=M[i][j]*x8[j];x8[i]=s/M[i][i];}
 return x8;
}
function warp(img,q,maxSide){
 var wT=Math.max(dist(q[0],q[1]),dist(q[3],q[2])),hT=Math.max(dist(q[0],q[3]),dist(q[1],q[2]));
 var k=Math.min(1,maxSide/Math.max(wT,hT));
 var ow=Math.max(8,Math.round(wT*k)),oh=Math.max(8,Math.round(hT*k));
 var sc=document.createElement('canvas');sc.width=img.width;sc.height=img.height;var sx=sc.getContext('2d');sx.drawImage(img,0,0);
 var S=sx.getImageData(0,0,img.width,img.height),sd=S.data,sw=img.width,sh=img.height;
 var H=solveH(q,[[0,0],[ow,0],[ow,oh],[0,oh]]);
 var out=new ImageData(ow,oh),od=out.data;
 for(var v=0;v<oh;v++)for(var u=0;u<ow;u++){
  var den=H[6]*u+H[7]*v+1,x=(H[0]*u+H[1]*v+H[2])/den,y=(H[3]*u+H[4]*v+H[5])/den;
  var o=(v*ow+u)*4;
  if(x<0)x=0;if(y<0)y=0;if(x>sw-1.001)x=sw-1.001;if(y>sh-1.001)y=sh-1.001;
  var x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i00=(y0*sw+x0)*4,i10=i00+4,i01=i00+sw*4,i11=i01+4;
  for(var c=0;c<3;c++)od[o+c]=(sd[i00+c]*(1-fx)+sd[i10+c]*fx)*(1-fy)+(sd[i01+c]*(1-fx)+sd[i11+c]*fx)*fy;
  od[o+3]=255;
 }
 return out;
}
function rotateData(id,rot){
 rot=((rot%360)+360)%360;if(!rot)return id;
 var w=id.width,h=id.height,nw=rot===180?w:h,nh=rot===180?h:w,o=new ImageData(nw,nh),s=id.data,d=o.data;
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var nx,ny;if(rot===90){nx=h-1-y;ny=x;}else if(rot===180){nx=w-1-x;ny=h-1-y;}else{nx=y;ny=w-1-x;}
  var a=(y*w+x)*4,b=(ny*nw+nx)*4;d[b]=s[a];d[b+1]=s[a+1];d[b+2]=s[a+2];d[b+3]=255;
 }
 return o;
}
// ---------------------------------------------------------- filtrlar
function luma(d,i){return 0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];}
function applyFilter(id,P){
 var f=P.filter,w=id.width,h=id.height,d=id.data,n=w*h,i;
 if(f!=='orig'){
  if(f==='bw'||f==='gray'||f==='color'||f==='sharp'){
   // yorug'lik tekislash: katta xira fon
   var gs=Math.max(1,Math.round(Math.max(w,h)/160)),sw=Math.ceil(w/gs),sh=Math.ceil(h/gs),sm=new Float32Array(sw*sh*3);
   for(var y=0;y<h;y++)for(var x=0;x<w;x++){var q=((y/gs|0)*sw+(x/gs|0))*3,p=(y*w+x)*4;sm[q]=Math.max(sm[q],d[p]);sm[q+1]=Math.max(sm[q+1],d[p+1]);sm[q+2]=Math.max(sm[q+2],d[p+2]);}
   var ch=[0,1,2].map(function(c){var a=new Float32Array(sw*sh);for(var j=0;j<sw*sh;j++)a[j]=sm[j*3+c];return boxBlur(boxBlur(a,sw,sh,4),sw,sh,4);});
   if(f==='bw'){
    var g=new Float32Array(n);for(i=0;i<n;i++)g[i]=luma(d,i*4);
    var bg=boxBlur(g,w,h,Math.max(6,Math.round(Math.min(w,h)/40)));
    var off=8+(P.contrast||0)*-0.1,thr=0.93-(P.bright||0)/600;
    for(i=0;i<n;i++){var v=g[i]>bg[i]*thr-off+ (P.bright||0)*0.15?255:0;d[i*4]=d[i*4+1]=d[i*4+2]=v;}
    return id;
   }
   for(var y2=0;y2<h;y2++)for(var x2=0;x2<w;x2++){
    var qi=(y2/gs|0)*sw+(x2/gs|0),p2=(y2*w+x2)*4;
    for(var c=0;c<3;c++){var b=Math.max(40,ch[c][qi]);d[p2+c]=Math.min(255,d[p2+c]/b*250);}
   }
   if(f==='gray')for(i=0;i<n;i++){var l=luma(d,i*4);d[i*4]=d[i*4+1]=d[i*4+2]=l;}
   if(f==='sharp'){ // yuqori kontrast
    for(i=0;i<n*4;i+=4)for(var cc=0;cc<3;cc++){var vv=(d[i+cc]-128)*1.5+128;d[i+cc]=vv<0?0:vv>255?255:vv;}
   }
  }
 }
 var br=(P.bright||0)*1.2,ct=1+(P.contrast||0)/100;
 if(br||ct!==1&&f!=='bw'){for(i=0;i<n*4;i+=4)for(var k=0;k<3;k++){var v2=(d[i+k]-128)*ct+128+br;d[i+k]=v2<0?0:v2>255?255:v2;}}
 return id;
}
function result(P,maxSide){
 var id=warp(P.img,P.quad,maxSide);
 id=applyFilter(id,P);
 return rotateData(id,P.rot);
}
function toCanvas(id){var c=document.createElement('canvas');c.width=id.width;c.height=id.height;c.getContext('2d').putImageData(id,0,0);return c;}

// ---------------------------------------------------------- sahifalar
function loadImage(url){return new Promise(function(res,rej){var i=new Image();i.onload=function(){res(i);};i.onerror=function(){rej(new Error('Rasm ochilmadi'));};i.src=url;});}
window.addPage=function(url){
 busy(true,'Hujjat aniqlanmoqda...');
 return loadImage(url).then(function(img){
  var big=Math.max(img.width,img.height);
  if(big>MAXSRC){var k=MAXSRC/big,c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return loadImage(c.toDataURL('image/jpeg',0.92));}
  return img;
 }).then(function(img){
  var det=detect(img);
  pages.push({img:img,quad:det.q,found:det.found,filter:'color',rot:0,bright:0,contrast:0});
  cur=pages.length-1;mode='crop';busy(false);refresh();
  if(!det.found)post('toast','Hujjat chegarasi aniqlanmadi — burchaklarni qo\'lda suring');
 }).catch(function(e){busy(false);post('error',e.message);});
};
function refresh(){
 $('empty').style.display=pages.length?'none':'flex';
 $('bar').style.display=pages.length?'flex':'none';
 buildStrip();fit();draw();syncBar();post('count',pages.length);
}
function buildStrip(){
 var s=$('strip');s.innerHTML='';
 pages.forEach(function(P,i){
  var d=document.createElement('div');d.className='th'+(i===cur?' on':'');
  var c=document.createElement('canvas');c.width=48;c.height=58;var x=c.getContext('2d');x.drawImage(P.img,0,0,48,58);d.appendChild(c);
  var t=document.createElement('i');t.textContent=i+1;d.appendChild(t);
  d.onclick=function(){if(i===cur)return;cur=i;mode=mode;refresh();};
  s.appendChild(d);
 });
 var a=document.createElement('div');a.id='add';a.textContent='+';a.onclick=function(){post('add');};s.appendChild(a);
}
function fit(){
 var W=stage.clientWidth,H=stage.clientHeight;cv.width=W;cv.height=H;
 if(cur<0)return;
 var P=pages[cur],iw,ih;
 if(mode==='crop'){iw=P.img.width;ih=P.img.height;}
 else{prevCache=null;var r=previewOf(P);iw=r.width;ih=r.height;}
 var s=Math.min((W-24)/iw,(H-24)/ih);view={s:s,x:(W-iw*s)/2,y:(H-ih*s)/2,w:iw,h:ih};
}
function previewOf(P){
 if(prevCache&&prevCache.P===P&&prevCache.key===key(P))return prevCache.c;
 var c=toCanvas(result(P,Math.max(900,Math.min(1400,Math.max(stage.clientWidth,stage.clientHeight)*devicePixelRatio))));
 prevCache={P:P,key:key(P),c:c};return c;
}
function key(P){return [P.filter,P.rot,P.bright,P.contrast,P.quad.join(',')].join('|');}
function draw(){
 ctx.clearRect(0,0,cv.width,cv.height);
 if(cur<0)return;
 var P=pages[cur];
 if(mode==='crop'){
  ctx.drawImage(P.img,view.x,view.y,view.w*view.s,view.h*view.s);
  var q=P.quad.map(toScr);
  ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.rect(0,0,cv.width,cv.height);
  ctx.moveTo(q[0][0],q[0][1]);for(var i=3;i>=0;i--)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();ctx.fill('evenodd');ctx.restore();
  ctx.strokeStyle='#4da3ff';ctx.lineWidth=2.5;ctx.beginPath();q.forEach(function(p,i){i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);});ctx.closePath();ctx.stroke();
  handles().forEach(function(h){ctx.beginPath();ctx.arc(h.p[0],h.p[1],h.mid?9:13,0,7);ctx.fillStyle=h.mid?'rgba(255,255,255,.9)':'#4da3ff';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle='#fff';ctx.stroke();});
  if(drag&&drag.loupe)drawLoupe();
 }else{
  var c=previewOf(P);ctx.fillStyle='#fff';ctx.fillRect(view.x,view.y,view.w*view.s,view.h*view.s);ctx.drawImage(c,view.x,view.y,view.w*view.s,view.h*view.s);
 }
}
function toScr(p){return [view.x+p[0]*view.s,view.y+p[1]*view.s];}
function toImg(x,y){return [(x-view.x)/view.s,(y-view.y)/view.s];}
function handles(){
 var q=pages[cur].quad.map(toScr),h=[];
 for(var i=0;i<4;i++)h.push({i:i,p:q[i]});
 for(var j=0;j<4;j++){var a=q[j],b=q[(j+1)%4];h.push({mid:true,e:j,p:[(a[0]+b[0])/2,(a[1]+b[1])/2]});}
 return h;
}
function drawLoupe(){
 var P=pages[cur],p=drag.pt,R=48,cx=p[0]<cv.width/2?cv.width-R-14:R+14,cy=R+14;
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.clip();ctx.fillStyle='#000';ctx.fillRect(cx-R,cy-R,2*R,2*R);
 var ip=toImg(p[0],p[1]),z=3,sw=2*R/(z*view.s);
 ctx.drawImage(P.img,ip[0]-sw/2,ip[1]-sw/2,sw,sw,cx-R,cy-R,2*R,2*R);
 ctx.restore();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();
 ctx.strokeStyle='#4da3ff';ctx.beginPath();ctx.moveTo(cx-8,cy);ctx.lineTo(cx+8,cy);ctx.moveTo(cx,cy-8);ctx.lineTo(cx,cy+8);ctx.stroke();
}
stage.addEventListener('pointerdown',function(e){
 if(cur<0||mode!=='crop')return;
 var r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,best=null,bd=44;
 handles().forEach(function(h){var d=Math.hypot(h.p[0]-x,h.p[1]-y);if(d<bd){bd=d;best=h;}});
 if(!best)return;
 drag={h:best,pt:[x,y],loupe:true,q0:pages[cur].quad.map(function(p){return p.slice();}),s0:toImg(x,y)};
 try{stage.setPointerCapture(e.pointerId);}catch(_){}
 e.preventDefault();draw();
});
stage.addEventListener('pointermove',function(e){
 if(!drag)return;
 var r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,P=pages[cur],ip=toImg(x,y),IW=P.img.width,IH=P.img.height;
 var cl=function(p){return [Math.max(0,Math.min(IW,p[0])),Math.max(0,Math.min(IH,p[1]))];};
 drag.pt=[x,y];
 if(drag.h.mid){
  var dx=ip[0]-drag.s0[0],dy=ip[1]-drag.s0[1],a=drag.h.e,b=(a+1)%4;
  P.quad[a]=cl([drag.q0[a][0]+dx,drag.q0[a][1]+dy]);P.quad[b]=cl([drag.q0[b][0]+dx,drag.q0[b][1]+dy]);
 }else P.quad[drag.h.i]=cl(ip);
 draw();e.preventDefault();
});
function endDrag(){if(drag){drag=null;prevCache=null;draw();}}
stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
window.addEventListener('resize',function(){fit();draw();});

// ---------------------------------------------------------- boshqaruv
function syncBar(){
 if(cur<0)return;var P=pages[cur];
 $('mCrop').classList.toggle('on',mode==='crop');$('mView').classList.toggle('on',mode==='view');
 ['orig','color','gray','bw','sharp'].forEach(function(f){var b=$('f_'+f);if(b)b.classList.toggle('on',P.filter===f);});
 $('bright').value=P.bright;$('contr').value=P.contrast;
}
function setMode(m){if(cur<0)return;mode=m;prevCache=null;if(m==='view')busy(true,'Qayta ishlanmoqda...');raf().then(function(){fit();draw();busy(false);syncBar();});}
$('mCrop').onclick=function(){setMode('crop');};
$('mView').onclick=function(){setMode('view');};
['orig','color','gray','bw','sharp'].forEach(function(f){$('f_'+f).onclick=function(){if(cur<0)return;pages[cur].filter=f;prevCache=null;if(mode==='crop')mode='view';busy(true,'Qayta ishlanmoqda...');raf().then(function(){fit();draw();busy(false);syncBar();});};});
$('rot').onclick=function(){if(cur<0)return;pages[cur].rot=(pages[cur].rot+90)%360;prevCache=null;if(mode==='crop')mode='view';busy(true);raf().then(function(){fit();draw();busy(false);syncBar();});};
$('auto').onclick=function(){if(cur<0)return;var d=detect(pages[cur].img);pages[cur].quad=d.q;mode='crop';prevCache=null;fit();draw();syncBar();if(!d.found)post('toast','Hujjat chegarasi aniqlanmadi');};
$('full').onclick=function(){if(cur<0)return;var P=pages[cur];P.quad=[[0,0],[P.img.width,0],[P.img.width,P.img.height],[0,P.img.height]];mode='crop';prevCache=null;fit();draw();};
$('del').onclick=function(){if(cur<0)return;pages.splice(cur,1);cur=Math.min(cur,pages.length-1);prevCache=null;refresh();};
$('adjb').onclick=function(){var a=$('adj');a.style.display=a.style.display==='flex'?'none':'flex';fit();draw();};
function adj(){if(cur<0)return;var P=pages[cur];P.bright=+$('bright').value;P.contrast=+$('contr').value;prevCache=null;if(mode==='crop')mode='view';fit();draw();syncBar();}
var adjT=null;$('bright').oninput=$('contr').oninput=function(){clearTimeout(adjT);adjT=setTimeout(adj,120);};
$('cam').onclick=function(){post('camera');};
$('gal').onclick=function(){post('gallery');};
$('cam2').onclick=function(){post('camera');};
$('gal2').onclick=function(){post('gallery');};
// PDF yaratish
function b64(u8){var s='',CH=0x8000;for(var i=0;i<u8.length;i+=CH)s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));return btoa(s);}
window.exportScan=function(mode2){
 if(!pages.length)return;
 busy(true,'PDF yaratilmoqda...');
 var PL=window.PDFLib,chain=PL.PDFDocument.create(),i=0;
 chain.then(function(doc){
  function next(){
   if(i>=pages.length)return doc.save();
   var P=pages[i++];
   return raf().then(function(){
    var c=toCanvas(result(P,2400)),isBW=P.filter==='bw';
    var url=c.toDataURL('image/jpeg',isBW?0.8:0.86),bin=atob(url.split(',')[1]),u=new Uint8Array(bin.length);
    for(var k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);
    return doc.embedJpg(u).then(function(img){
     var wpt=c.width*72/200,hpt=c.height*72/200,pg=doc.addPage([wpt,hpt]);pg.drawImage(img,{x:0,y:0,width:wpt,height:hpt});
    });
   }).then(next);
  }
  return next();
 }).then(function(out){busy(false);post('pdf',JSON.stringify({mode:mode2,b64:b64(new Uint8Array(out))}));})
 .catch(function(e){busy(false);post('error','PDF yaratilmadi: '+(e&&e.message||e));});
};
window.scanCount=function(){return pages.length;};
// test uchun
window.__scan={detect:detect,pages:pages,result:result};
refresh();
})();
