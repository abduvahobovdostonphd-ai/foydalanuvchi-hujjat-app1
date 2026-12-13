(function(){
'use strict';
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
var $=function(i){return document.getElementById(i);};
var pages=[],cur=-1,mode='crop',MAXSRC=4200,drag=null;
var stage=$('stage'),cv=$('cv'),ctx=cv.getContext('2d');
var view={x:0,y:0,s:1,w:0,h:0}; // rasm -> ekran
var prevCache=null;

// ---------------------------------------------------------- yordamchilar
function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
function busy(on,txt){$('busy').style.display=on?'flex':'none';if(txt)$('busy').textContent=txt;}
function raf(){return new Promise(function(r){setTimeout(r,16);});}
// ---------------------------------------------------------- hujjat chegarasini aniqlash
function detect(img){
 var W=img.width,H=img.height,sc=Math.min(1,640/Math.max(W,H)),w=Math.max(16,Math.round(W*sc)),h=Math.max(16,Math.round(H*sc));
 var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);
 var d=x.getImageData(0,0,w,h).data,g0=new Float32Array(w*h),i;
 for(i=0;i<w*h;i++)g0[i]=0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2];
 var E=edgeMap(boxBlur(boxBlur(g0,w,h,2),w,h,1),w,h);
 var cands=[];
 // 1) segmentatsiya nomzodlari (kichik rasmda)
 var s2=Math.min(1,360/Math.max(w,h)),sw=Math.max(8,Math.round(w*s2)),sh=Math.max(8,Math.round(h*s2));
 var c2=document.createElement('canvas');c2.width=sw;c2.height=sh;c2.getContext('2d').drawImage(c,0,0,sw,sh);
 var d2=c2.getContext('2d').getImageData(0,0,sw,sh).data,g=new Float32Array(sw*sh);
 for(i=0;i<sw*sh;i++)g[i]=0.299*d2[i*4]+0.587*d2[i*4+1]+0.114*d2[i*4+2];
 g=boxBlur(g,sw,sh,3);g=boxBlur(g,sw,sh,3);
 [false,true].forEach(function(inv){
  var th=otsu(g),m=new Uint8Array(sw*sh),k;
  for(k=0;k<sw*sh;k++)m[k]=((g[k]>th)!==inv)?1:0;
  m=close(m,sw,sh);var comp=largestComp(m,sw,sh);if(!comp)return;
  var frac=comp.n/(sw*sh);if(frac<0.1||frac>0.98)return;
  var q=quadFromPoints(comp.pts);if(!q)return;q=refineQuad(q,comp.pts)||q;
  cands.push(q.map(function(p){return [p[0]/s2,p[1]/s2];}));
 });
 // 2) Hough chiziqlari nomzodlari
 houghQuads(E,w,h).forEach(function(q){cands.push(q);});
 var best=null;
 cands.forEach(function(q0){
  var sc0=quadScore(q0,E,w,h),q=q0;
  if(sc0.s>0.2){var rq0=refineByEdges(q0,sc0.pol,E,w,h),sr0=quadScore(rq0,E,w,h);if(sr0.s>=sc0.s){q=rq0;}}
  var sco=quadScore(q,E,w,h);
  if(sco.s>0&&(!best||sco.s>best.s))best={s:sco.s,q:q,pol:sco.pol};
 });
 if(best){
  var rq=refineByEdges(best.q,best.pol,E,w,h);
  var s3=quadScore(rq,E,w,h);if(s3.s>=best.s*0.9)best.q=rq;
 }
 var inset=function(){return [[W*0.06,H*0.06],[W*0.94,H*0.06],[W*0.94,H*0.94],[W*0.06,H*0.94]];};
 window.__E=E;window.__quadScore=quadScore;
 if(!best||best.s<0.42)return {q:inset(),found:false,score:best?best.s:0};
 return {q:orderQuad(best.q).map(function(p){return [Math.max(0,Math.min(W,p[0]/sc)),Math.max(0,Math.min(H,p[1]/sc))];}),found:true,score:best.s};
}
// qirra xaritasi: gradient (gx,gy), kattalik
function edgeMap(g,w,h){
 var gx=new Float32Array(w*h),gy=new Float32Array(w*h),mag=new Float32Array(w*h),x,y;
 for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){
  var p=y*w+x,a=g[p-w-1],b=g[p-w],c=g[p-w+1],d=g[p-1],f=g[p+1],gg=g[p+w-1],hh=g[p+w],ii=g[p+w+1];
  var sx=(c+2*f+ii)-(a+2*d+gg),sy=(gg+2*hh+ii)-(a+2*b+c);
  gx[p]=sx;gy[p]=sy;mag[p]=Math.sqrt(sx*sx+sy*sy);
 }
 var vals=[],st=Math.max(1,Math.floor(w*h/20000));
 for(var k=0;k<w*h;k+=st)vals.push(mag[k]);
 vals.sort(function(a,b){return a-b;});
 var th=Math.max(22,Math.min(50,vals[Math.floor(vals.length*0.93)]));
 return {gx:gx,gy:gy,mag:mag,th:th};
}
function houghQuads(E,w,h){
 var diag=Math.ceil(Math.hypot(w,h)),RN=2*diag+3,TN=180,acc=new Int32Array(RN*TN),cs=[],sn=[],t,i;
 for(t=0;t<TN;t++){cs.push(Math.cos(t*Math.PI/TN));sn.push(Math.sin(t*Math.PI/TN));}
 var mag=E.mag,th=E.th*1.1,x,y;
 for(y=2;y<h-2;y++)for(x=2;x<w-2;x++){
  if(mag[y*w+x]<th)continue;
  // gradient yo'nalishi atrofida +-20 daraja
  var ga=Math.atan2(E.gy[y*w+x],E.gx[y*w+x]),gt=Math.round(((ga*180/Math.PI)%180+180)%180);
  for(var dt=-5;dt<=5;dt++){t=(gt+dt+TN)%TN;var r=Math.round(x*cs[t]+y*sn[t])+diag+1;acc[r*TN+t]++;}
 }
 var peaks=[],mx=0,mxc=[0,0];
 for(i=0;i<acc.length;i++){var tt=i%TN,cl=(tt>=45&&tt<135)?1:0;if(acc[i]>mxc[cl])mxc[cl]=acc[i];if(acc[i]>mx)mx=acc[i];}
 var thr=Math.max(14,Math.min(mxc[0],mxc[1])*0.3);
 for(var r2=1;r2<RN-1;r2++)for(t=0;t<TN;t++){
  var v=acc[r2*TN+t];var cls=(t>=45&&t<135)?1:0;if(v<Math.max(14,mxc[cls]*0.2))continue;
  if(v>=acc[(r2-1)*TN+t]&&v>=acc[(r2+1)*TN+t]&&v>=acc[r2*TN+(t+1)%TN]&&v>=acc[r2*TN+(t+TN-1)%TN])peaks.push({v:v,r:r2-diag-1,t:t});
 }
 peaks.sort(function(a,b){return b.v-a.v;});
 var lines=[],nH=0,nV=0;
 function simil(L,p){
  var dtt=Math.abs(L.t-p.t);dtt=Math.min(dtt,TN-dtt);
  if(dtt>7)return false;
  var a1=L.t*Math.PI/TN,a2=p.t*Math.PI/TN,cx=w/2,cy=h/2;
  var o1=cx*Math.cos(a1)+cy*Math.sin(a1)-L.r,o2=cx*Math.cos(a2)+cy*Math.sin(a2)-p.r;
  return Math.abs(o1-o2)<Math.max(10,diag*0.025);
 }
 var picked=[];
 peaks.forEach(function(p){
  var isH=(p.t>=45&&p.t<135);
  if(isH?nH>=90:nV>=60)return;
  for(var k=0;k<picked.length;k++)if(simil(picked[k],p))return;
  p.h=isH;picked.push(p);if(isH)nH++;else nV++;
 });
 picked.forEach(function(p){p.run=lineRun(E,w,h,p,cs,sn,diag);});
 var minRun=0.22*Math.min(w,h);
 var Hp=picked.filter(function(p){return p.h&&p.run>=minRun;}).sort(function(a,b){return b.run-a.run;}).slice(0,40);
 var Vp=picked.filter(function(p){return !p.h&&p.run>=minRun;}).sort(function(a,b){return b.run-a.run;}).slice(0,26);
 lines=Hp.concat(Vp);nH=Hp.length;nV=Vp.length;
 var Ls=lines.map(function(p){var a=p.t*Math.PI/TN;return {n:[Math.cos(a),Math.sin(a)],r:p.r,t:p.t,v:p.v,h:p.h};});
 function inter(l1,l2){var det=l1.n[0]*l2.n[1]-l1.n[1]*l2.n[0];if(Math.abs(det)<0.17)return null;return [(l1.r*l2.n[1]-l2.r*l1.n[1])/det,(l2.r*l1.n[0]-l1.r*l2.n[0])/det];}
 var Hs=Ls.filter(function(l){return l.h;}),Vs=Ls.filter(function(l){return !l.h;}),area0=w*h,cand=[];
 var a,b,cc,dd;
 for(a=0;a<Hs.length;a++)for(b=a+1;b<Hs.length;b++){
  var A1=Hs[a],A2=Hs[b];
  for(cc=0;cc<Vs.length;cc++)for(dd=cc+1;dd<Vs.length;dd++){
   var B1=Vs[cc],B2=Vs[dd];
   var P1=inter(A1,B1),P2=inter(A1,B2),P3=inter(A2,B2),P4=inter(A2,B1);
   if(!P1||!P2||!P3||!P4)continue;
   var q=[P1,P2,P3,P4];
   if(!isConvex(q))continue;
   var ar=polyArea(q);if(ar<area0*0.15||ar>area0*1.5)continue;
   var ok=true;
   for(var k=0;k<4;k++)if(q[k][0]<-w*0.12||q[k][0]>w*1.12||q[k][1]<-h*0.12||q[k][1]>h*1.12){ok=false;break;}
   if(!ok)continue;
   cand.push({q:q,v:A1.v+A2.v+B1.v+B2.v});
  }
 }
 cand.forEach(function(c){c.cs=quadScore(c.q,E,w,h,true).s+0.05*polyArea(c.q)/(w*h);});
 cand.sort(function(a,b){return b.cs-a.cs;});
 return cand.slice(0,60).map(function(c){return c.q;});
}
// chiziq bo'ylab eng uzun uzluksiz qirra qismi (piksel)
function lineRun(E,w,h,p,cs,sn,diag){
 var nx=cs[p.t],ny=sn[p.t],ux=-ny,uy=nx,ox=nx*p.r,oy=ny*p.r,best=0,run=0,gap=0,gs=0;
 var run2=0,gap2=0,best2=0;
 for(var s=-diag;s<=diag;s+=1){
  var px=ox+ux*s,py=oy+uy*s;
  if(px<2||py<2||px>w-3||py>h-3){if(run>best)best=run;if(run2>best2)best2=run2;run=0;gap=0;run2=0;gap2=0;continue;}
  var hit1=false,hit2=false;
  for(var o=-2;o<=2;o++){
   var X=Math.round(px+nx*o),Y=Math.round(py+ny*o),q=Y*w+X,m=E.mag[q];
   if(m<E.th*0.8)continue;
   var dot=(E.gx[q]*nx+E.gy[q]*ny)/m;
   if(dot>0.8)hit1=true;else if(dot<-0.8)hit2=true;
  }
  if(hit1){run++;gap=0;}else{gap++;if(gap>4){if(run>best)best=run;run=0;}else run++;}
  if(hit2){run2++;gap2=0;}else{gap2++;if(gap2>4){if(run2>best2)best2=run2;run2=0;}else run2++;}
 }
 return Math.max(best,run,best2,run2);
}
function isConvex(q){
 var sg=0;
 for(var i=0;i<4;i++){
  var a=q[i],b=q[(i+1)%4],c=q[(i+2)%4],cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  if(Math.abs(cr)<1e-6)return false;
  var s=cr>0?1:-1;if(sg&&s!==sg)return false;sg=s;
 }
 return true;
}
// to'rtburchak qirralarini qirra xaritasi bilan baholash (0..1)
function quadScore(q,E,w,h,fast){
 var oq=orderQuad(q),cx=0,cy=0,k;
 for(k=0;k<4;k++){cx+=oq[k][0]/4;cy+=oq[k][1]/4;}
 var best={s:0,pol:1};
 [1,-1].forEach(function(pol){
  var covs=[],inside=0;
  for(var e=0;e<4;e++){
   var a=oq[e],b=oq[(e+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);
   if(L<8){covs.push(0);continue;}
   var ux=dx/L,uy=dy/L,nx=-uy,ny=ux;
   if((cx-a[0])*nx+(cy-a[1])*ny<0){nx=-nx;ny=-ny;} // ichkariga
   var N=fast?Math.max(10,Math.round(L/12)):Math.max(12,Math.round(L/4)),hit=0,tot=0;
   for(var i=0;i<N;i++){
    var t=0.02+0.96*(i+0.5)/N,px=a[0]+dx*t,py=a[1]+dy*t;
    if(px<2||py<2||px>w-3||py>h-3){continue;} // kadrdan tashqarida
    tot++;
    var ok=false;
    for(var o=-3;o<=3&&!ok;o+=(fast?2:1)){
     var X=Math.round(px+nx*o),Y=Math.round(py+ny*o);if(X<1||Y<1||X>=w-1||Y>=h-1)continue;
     var p=Y*w+X,m=E.mag[p];if(m<E.th*0.8)continue;
     var dot=(E.gx[p]*nx+E.gy[p]*ny)/m*pol; // pol=1: ichkari yorug'
     if(dot>0.72)ok=true;
    }
    if(ok)hit++;
   }
   if(tot<N*0.25){covs.push(0.4);continue;} // asosan kadrdan tashqarida
   covs.push(hit/tot);
  }
  var mean=(covs[0]+covs[1]+covs[2]+covs[3])/4,mn=Math.min.apply(null,covs);
  var ar=polyArea(oq)/(w*h);
  var s=(0.55*mean+0.45*mn)*(0.3+0.7*Math.min(1,ar/0.45));
  if(ar<0.1)s=0;
  if(s>best.s)best={s:s,pol:pol};
 });
 return best;
}
// har bir qirrani atrofidagi qirra piksellariga eng kichik kvadratlar bilan moslash
function refineByEdges(q,pol,E,w,h){
 var oq=orderQuad(q),cx=0,cy=0,k;
 for(k=0;k<4;k++){cx+=oq[k][0]/4;cy+=oq[k][1]/4;}
 var cur=oq.map(function(p){return p.slice();});
 for(var it=0;it<3;it++){
  var lines=[];
  for(var e=0;e<4;e++){
   var a=cur[e],b=cur[(e+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,nx=-uy,ny=ux;
   if((cx-a[0])*nx+(cy-a[1])*ny<0){nx=-nx;ny=-ny;}
   var rad=Math.max(2,6-it*2),pts=[];
   for(var i=0;i<Math.round(L);i++){
    var t=0.04+0.92*i/Math.max(1,Math.round(L)),px=a[0]+dx*t,py=a[1]+dy*t,bm=0,bx=0,by=0;
    for(var o=-rad;o<=rad;o++){
     var X=Math.round(px+nx*o),Y=Math.round(py+ny*o);if(X<1||Y<1||X>=w-1||Y>=h-1)continue;
     var p=Y*w+X,m=E.mag[p];
     if(m>bm&&m>=E.th*0.8&&(E.gx[p]*nx+E.gy[p]*ny)/m*pol>0.72){bm=m;bx=X;by=Y;}
    }
    if(bm)pts.push([bx,by]);
   }
   if(pts.length<Math.max(8,L*0.25)){lines.push(null);continue;}
   var mx=0,my=0;pts.forEach(function(p){mx+=p[0];my+=p[1];});mx/=pts.length;my/=pts.length;
   var sxx=0,sxy=0,syy=0;pts.forEach(function(p){var X=p[0]-mx,Y=p[1]-my;sxx+=X*X;sxy+=X*Y;syy+=Y*Y;});
   var th=0.5*Math.atan2(2*sxy,sxx-syy);
   // chetki nuqtalarni olib tashlab qayta moslash
   var lx=Math.cos(th),ly=Math.sin(th),res=pts.filter(function(p){return Math.abs(-(p[0]-mx)*ly+(p[1]-my)*lx)<2.2;});
   if(res.length>=8&&res.length<pts.length){
    mx=0;my=0;res.forEach(function(p){mx+=p[0];my+=p[1];});mx/=res.length;my/=res.length;sxx=sxy=syy=0;
    res.forEach(function(p){var X=p[0]-mx,Y=p[1]-my;sxx+=X*X;sxy+=X*Y;syy+=Y*Y;});th=0.5*Math.atan2(2*sxy,sxx-syy);
   }
   // yo'nalish asl qirraga yaqin bo'lsin
   if(Math.abs(Math.sin(th)*ux-Math.cos(th)*uy)>0.25){lines.push(null);continue;}
   lines.push([mx,my,Math.cos(th),Math.sin(th)]);
  }
  var out=[];
  for(var j=0;j<4;j++){
   var l1=lines[(j+3)%4],l2=lines[j];
   if(!l1||!l2){out.push(cur[j]);continue;}
   var det=l1[2]*(-l2[3])-l1[3]*(-l2[2]);
   if(Math.abs(det)<0.05){out.push(cur[j]);continue;}
   var rx=l2[0]-l1[0],ry=l2[1]-l1[1],t=(rx*(-l2[3])-ry*(-l2[2]))/det,pt=[l1[0]+l1[2]*t,l1[1]+l1[3]*t];
   if(dist(pt,cur[j])>Math.hypot(w,h)*0.06)pt=cur[j];
   out.push(pt);
  }
  cur=out;
 }
 return cur;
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
// sifatli kichraytirish: yarmidan bosqichma-bosqich (aliasing / moire bo'lmasligi uchun)
function downscale(img,tw,th){
 var cw=img.width,ch=img.height,src=img,c;
 if(tw>=cw&&th>=ch){c=document.createElement('canvas');c.width=cw;c.height=ch;c.getContext('2d').drawImage(img,0,0);return c;}
 while(cw/2>=tw||ch/2>=th){
  var nw=Math.max(tw,Math.ceil(cw/2)),nh=Math.max(th,Math.ceil(ch/2));
  c=document.createElement('canvas');c.width=nw;c.height=nh;var x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(src,0,0,nw,nh);
  src=c;cw=nw;ch=nh;
 }
 c=document.createElement('canvas');c.width=tw;c.height=th;var x2=c.getContext('2d');x2.imageSmoothingEnabled=true;x2.imageSmoothingQuality='high';x2.drawImage(src,0,0,tw,th);
 return c;
}
function warp(img,q,maxSide){
 var wT=Math.max(dist(q[0],q[1]),dist(q[3],q[2])),hT=Math.max(dist(q[0],q[3]),dist(q[1],q[2]));
 var k=Math.min(1,maxSide/Math.max(wT,hT));
 var ow=Math.max(8,Math.round(wT*k)),oh=Math.max(8,Math.round(hT*k));
 var qs=q,sf=Math.min(1,Math.max(ow/Math.max(1,wT),oh/Math.max(1,hT))*1.02);
 var sw=Math.max(8,Math.round(img.width*sf)),sh=Math.max(8,Math.round(img.height*sf));
 var sc=downscale(img,sw,sh),sx=sc.getContext('2d');
 var S=sx.getImageData(0,0,sw,sh),sd=S.data;
 qs=q.map(function(p){return [p[0]*sw/img.width,p[1]*sh/img.height];});
 var H=solveH(qs,[[0,0],[ow,0],[ow,oh],[0,oh]]);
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
function sharpen(id,amt){
 var w=id.width,h=id.height,d=id.data,src=new Uint8ClampedArray(d),x,y,c;
 for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){
  var p=(y*w+x)*4;
  for(c=0;c<3;c++){
   var v=src[p+c],nb=src[p-4+c]+src[p+4+c]+src[p-w*4+c]+src[p+w*4+c];
   var r=v+amt*(4*v-nb);d[p+c]=r<0?0:r>255?255:r;
  }
 }
 return id;
}
function result(P,maxSide){
 var id=warp(P.img,P.quad,maxSide);
 id=sharpen(id,0.55);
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
  if(big>MAXSRC){var k=MAXSRC/big,c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);var cx2=c.getContext('2d');cx2.imageSmoothingQuality='high';cx2.drawImage(img,0,0,c.width,c.height);return loadImage(c.toDataURL('image/jpeg',0.95));}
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
 var W=stage.clientWidth,H=stage.clientHeight,D=window.devicePixelRatio||1;cv.width=Math.round(W*D);cv.height=Math.round(H*D);cv.style.width=W+'px';cv.style.height=H+'px';
 if(cur<0)return;
 var P=pages[cur],iw,ih;
 if(mode==='crop'){iw=P.img.width;ih=P.img.height;}
 else{prevCache=null;view.fit=0;var r=previewOf(P);iw=r.width;ih=r.height;}
 var s=Math.min((W-24)/iw,(H-24)/ih);view={s:s,x:(W-iw*s)/2,y:(H-ih*s)/2,w:iw,h:ih,fit:s};
}
var gesturing=false;
function zbucket(){var z=view.fit?view.s/view.fit:1;return z>2.2?3:z>1.25?2:1;}
function previewOf(P){
 var zb=gesturing&&prevCache&&prevCache.P===P&&prevCache.key===key(P)?prevCache.zb:zbucket();
 if(prevCache&&prevCache.P===P&&prevCache.key===key(P)&&prevCache.zb>=zb)return prevCache.c;
 var q=P.quad,wT=Math.max(dist(q[0],q[1]),dist(q[3],q[2])),hT=Math.max(dist(q[0],q[3]),dist(q[1],q[2])),a=wT/Math.max(1,hT);
 if(P.rot%180)a=1/a;
 var Wp=Math.max(50,stage.clientWidth-24),Hp=Math.max(50,stage.clientHeight-24),dw,dh;
 if(Wp/Hp<a){dw=Wp;dh=Wp/a;}else{dh=Hp;dw=Hp*a;}
 var dpr=window.devicePixelRatio||1,disp=Math.max(dw,dh)*dpr; // ekrandagi aniq piksel o'lchami (1:1)
 var c=toCanvas(result(P,Math.max(700,Math.min(3400,disp*(zb===1?1:zb===2?2:3.2)))));
 prevCache={P:P,key:key(P),c:c,zb:zb};return c;
}
function key(P){return [P.filter,P.rot,P.bright,P.contrast,P.quad.join(',')].join('|');}
function draw(){
 var D=window.devicePixelRatio||1,CW=stage.clientWidth,CH=stage.clientHeight;
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);ctx.setTransform(D,0,0,D,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 if(cur<0)return;
 var P=pages[cur];
 if(mode==='crop'){
  var zf=view.fit?view.s/view.fit:1,src=P.img;
  if(zf<1.6&&Math.max(P.img.width,P.img.height)>1800){if(!P.mid)P.mid=downscale(P.img,Math.round(P.img.width*1800/Math.max(P.img.width,P.img.height)),Math.round(P.img.height*1800/Math.max(P.img.width,P.img.height)));src=P.mid;}
  ctx.drawImage(src,view.x,view.y,view.w*view.s,view.h*view.s);
  var q=P.quad.map(toScr);
  ctx.save();ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.rect(0,0,CW,CH);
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
 var P=pages[cur],p=drag.pt,R=48,cx=p[0]<stage.clientWidth/2?stage.clientWidth-R-14:R+14,cy=R+14;
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.clip();ctx.fillStyle='#000';ctx.fillRect(cx-R,cy-R,2*R,2*R);
 var ip=toImg(p[0],p[1]),z=3,sw=2*R/(z*view.s);
 ctx.drawImage(P.img,ip[0]-sw/2,ip[1]-sw/2,sw,sw,cx-R,cy-R,2*R,2*R);
 ctx.restore();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();
 ctx.strokeStyle='#4da3ff';ctx.beginPath();ctx.moveTo(cx-8,cy);ctx.lineTo(cx+8,cy);ctx.moveTo(cx,cy-8);ctx.lineTo(cx,cy+8);ctx.stroke();
}
var ptrs={},gest=null,pan=null,lastTap=null,moved=0;
function clampView(){
 var W=stage.clientWidth,H=stage.clientHeight,iw=view.w*view.s,ih=view.h*view.s,m=60;
 if(iw<=W)view.x=(W-iw)/2;else view.x=Math.max(W-iw-m,Math.min(m,view.x));
 if(ih<=H)view.y=(H-ih)/2;else view.y=Math.max(H-ih-m,Math.min(m,view.y));
}
function zoomAt(cx,cy,ns){
 var ip=toImg(cx,cy);ns=Math.max(view.fit*0.98,Math.min(view.fit*10,ns));
 view.s=ns;view.x=cx-ip[0]*ns;view.y=cy-ip[1]*ns;clampView();
}
function relayout(){ // zoom tugagach yuqori aniqlikdagi natijani qayta chizish
 gesturing=false;
 if(mode==='view'&&cur>=0){var P=pages[cur];if(zbucket()>(prevCache&&prevCache.zb||1)){busy(true,'Aniqlik oshirilmoqda...');raf().then(function(){draw();busy(false);});return;}}
 draw();
}
function pos(e){var r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
stage.addEventListener('pointerdown',function(e){
 if(cur<0)return;
 var p=pos(e);ptrs[e.pointerId]=p;
 var ids=Object.keys(ptrs);
 try{stage.setPointerCapture(e.pointerId);}catch(_){}
 if(ids.length>=2){
  var a=ptrs[ids[0]],b=ptrs[ids[1]];
  drag=null;pan=null;gesturing=true;
  gest={d0:Math.hypot(a[0]-b[0],a[1]-b[1])||1,s0:view.s,ip:toImg((a[0]+b[0])/2,(a[1]+b[1])/2)};
  e.preventDefault();return;
 }
 moved=0;
 var best=null;
 if(mode==='crop'){
  var bd=44;
  handles().forEach(function(h){var d=Math.hypot(h.p[0]-p[0],h.p[1]-p[1]);if(d<bd){bd=d;best=h;}});
 }
 if(best){
  drag={h:best,pt:p,loupe:true,q0:pages[cur].quad.map(function(q){return q.slice();}),s0:toImg(p[0],p[1])};
  e.preventDefault();draw();return;
 }
 pan={x:p[0],y:p[1],vx:view.x,vy:view.y,t:Date.now()};
 e.preventDefault();
});
stage.addEventListener('pointermove',function(e){
 if(!ptrs[e.pointerId])return;
 var p=pos(e);ptrs[e.pointerId]=p;
 if(gest){
  var ids=Object.keys(ptrs);if(ids.length<2)return;
  var a=ptrs[ids[0]],b=ptrs[ids[1]],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  var ns=Math.max(view.fit*0.98,Math.min(view.fit*10,gest.s0*d/gest.d0));
  view.s=ns;view.x=cx-gest.ip[0]*ns;view.y=cy-gest.ip[1]*ns;clampView();draw();e.preventDefault();return;
 }
 if(drag){
  var P=pages[cur],ip=toImg(p[0],p[1]),IW=P.img.width,IH=P.img.height;
  var cl=function(q){return [Math.max(0,Math.min(IW,q[0])),Math.max(0,Math.min(IH,q[1]))];};
  drag.pt=p;
  if(drag.h.mid){
   var dx=ip[0]-drag.s0[0],dy=ip[1]-drag.s0[1],a2=drag.h.e,b2=(a2+1)%4;
   P.quad[a2]=cl([drag.q0[a2][0]+dx,drag.q0[a2][1]+dy]);P.quad[b2]=cl([drag.q0[b2][0]+dx,drag.q0[b2][1]+dy]);
  }else P.quad[drag.h.i]=cl(ip);
  draw();e.preventDefault();return;
 }
 if(pan){
  var dx2=p[0]-pan.x,dy2=p[1]-pan.y;moved=Math.max(moved,Math.hypot(dx2,dy2));
  if(view.s>view.fit*1.02){gesturing=true;view.x=pan.vx+dx2;view.y=pan.vy+dy2;clampView();draw();}
  e.preventDefault();
 }
});
function endPtr(e){
 var had=!!ptrs[e.pointerId];delete ptrs[e.pointerId];
 if(!had)return;
 var n=Object.keys(ptrs).length;
 if(gest&&n<2){gest=null;pan=null;relayout();return;}
 if(drag){drag=null;prevCache=null;draw();return;}
 if(pan&&n===0){
  var wasTap=moved<8&&Date.now()-pan.t<350;
  pan=null;
  if(wasTap){
   var p=pos(e),now=Date.now();
   if(lastTap&&now-lastTap.t<320&&Math.hypot(lastTap.x-p[0],lastTap.y-p[1])<40){
    gesturing=false;
    if(view.s>view.fit*1.3){view.s=view.fit;fit0();}else zoomAt(p[0],p[1],view.fit*2.6);
    lastTap=null;relayout();return;
   }
   lastTap={t:now,x:p[0],y:p[1]};
  }
  relayout();
 }
}
function fit0(){var W=stage.clientWidth,H=stage.clientHeight;view.s=view.fit;view.x=(W-view.w*view.s)/2;view.y=(H-view.h*view.s)/2;}
stage.addEventListener('pointerup',endPtr);stage.addEventListener('pointercancel',endPtr);
stage.addEventListener('wheel',function(e){if(cur<0)return;e.preventDefault();var p=pos(e);gesturing=true;zoomAt(p[0],p[1],view.s*(e.deltaY<0?1.18:1/1.18));draw();clearTimeout(window.__wt);window.__wt=setTimeout(relayout,200);},{passive:false});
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
    var c=toCanvas(result(P,3600)),isBW=P.filter==='bw';
    var url=c.toDataURL('image/jpeg',isBW?0.88:0.92),bin=atob(url.split(',')[1]),u=new Uint8Array(bin.length);
    for(var k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);
    return doc.embedJpg(u).then(function(img){
     var dpi=Math.max(c.width,c.height)>2800?300:200,wpt=c.width*72/dpi,hpt=c.height*72/dpi,pg=doc.addPage([wpt,hpt]);pg.drawImage(img,{x:0,y:0,width:wpt,height:hpt});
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
