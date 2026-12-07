(function(){
'use strict';
var D=window.XDATA||{parts:{}};
var NS_R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
function X(s){return new DOMParser().parseFromString(s,'application/xml');}
function kid(e,n){if(!e)return null;for(var c=e.firstElementChild;c;c=c.nextElementSibling)if(c.localName===n)return c;return null;}
function kids(e,n){var o=[];if(!e)return o;for(var c=e.firstElementChild;c;c=c.nextElementSibling)if(!n||c.localName===n)o.push(c);return o;}
function descs(el,name,out){out=out||[];if(!el)return out;for(var c=el.firstElementChild;c;c=c.nextElementSibling){if(c.localName===name)out.push(c);descs(c,name,out);}return out;}
function at(e,n,d){var v=e?e.getAttribute(n):null;return v===null||v===undefined?d:v;}
function ai(e,n,d){var v=e?e.getAttribute(n):null;if(v===null||v===undefined||v==='')return d;var x=parseFloat(v);return isNaN(x)?d:x;}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function num(v){return Math.round(v*100)/100;}
var EMU=9525;
function px(e){return e/EMU;}
function normPath(dir,t){
 if(t.charAt(0)==='/')return t.substr(1);
 var p=(dir+'/'+t).split('/'),o=[];
 p.forEach(function(s){if(s==='..')o.pop();else if(s!=='.'&&s!=='')o.push(s);});
 return o.join('/');
}
var relCache={};
function relsOf(path){
 if(relCache[path])return relCache[path];
 var dir=path.substring(0,path.lastIndexOf('/')),file=path.substring(path.lastIndexOf('/')+1),rp=dir+'/_rels/'+file+'.rels',t=D.parts[rp],out={};
 if(t)kids(X(t).documentElement,'Relationship').forEach(function(r){
  var tg=r.getAttribute('Target'),mode=r.getAttribute('TargetMode');
  out[r.getAttribute('Id')]={type:(r.getAttribute('Type')||'').split('/').pop(),target:mode==='External'?tg:normPath(dir,tg),ext:mode==='External'};
 });
 relCache[path]=out;return out;
}
var xmlCache={};
function doc(path){if(xmlCache[path])return xmlCache[path];var s=D.parts[path];if(s===undefined)return null;return xmlCache[path]=X(s).documentElement;}
function mediaUrl(path){if(D.media&&D.media[path])return D.media[path];return '/m/'+path.split('/').map(encodeURIComponent).join('/');}

// ------------------------------------------------------------------ rang
var theme={colors:{},major:'Calibri Light',minor:'Calibri',fill:[],line:[],effect:[],bgFill:[]};
function loadTheme(path){
 var r=doc(path);if(!r)return;
 var th=kid(r,'themeElements'),cs=kid(th,'clrScheme');
 kids(cs).forEach(function(c){var k=c.localName,v=c.firstElementChild;if(!v)return;theme.colors[k]=v.localName==='sysClr'?(at(v,'lastClr','000000')):at(v,'val','000000');});
 var fs=kid(th,'fontScheme');
 if(fs){var mj=kid(kid(fs,'majorFont'),'latin'),mn=kid(kid(fs,'minorFont'),'latin');if(mj)theme.major=at(mj,'typeface',theme.major);if(mn)theme.minor=at(mn,'typeface',theme.minor);}
 var fm=kid(th,'fmtScheme');
 if(fm){theme.fill=kids(kid(fm,'fillStyleLst'));theme.line=kids(kid(fm,'lnStyleLst'));theme.effect=kids(kid(fm,'effectStyleLst'));theme.bgFill=kids(kid(fm,'bgFillStyleLst'));}
}
function s2lin(c){c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);}
function lin2s(l){l=Math.max(0,Math.min(1,l));return 255*(l<=0.0031308?l*12.92:1.055*Math.pow(l,1/2.4)-0.055);}
function hex2(n){n=Math.max(0,Math.min(255,Math.round(n)));return (n<16?'0':'')+n.toString(16);}
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),h=0,s=0,l=(mx+mn)/2;
 if(mx!==mn){var d=mx-mn;s=l>0.5?d/(2-mx-mn):d/(mx+mn);if(mx===r)h=(g-b)/d+(g<b?6:0);else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h/=6;}
 return [h,s,l];}
function hsl2rgb(h,s,l){function f(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;}
 if(s===0){var v=l*255;return [v,v,v];}
 var q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;return [f(p,q,h+1/3)*255,f(p,q,h)*255,f(p,q,h-1/3)*255];}
var PRST={black:'000000',white:'FFFFFF',red:'FF0000',green:'008000',blue:'0000FF',yellow:'FFFF00',gray:'808080',grey:'808080',orange:'FFA500',purple:'800080',cyan:'00FFFF',magenta:'FF00FF',lime:'00FF00',navy:'000080',teal:'008080',maroon:'800000',silver:'C0C0C0',olive:'808000',aqua:'00FFFF',fuchsia:'FF00FF',darkBlue:'00008B',darkRed:'8B0000',darkGreen:'006400',lightGray:'D3D3D3',darkGray:'A9A9A9',dkGray:'A9A9A9',ltGray:'D3D3D3',pink:'FFC0CB',brown:'A52A2A',gold:'FFD700'};
var ctxS={clrMap:{bg1:'lt1',tx1:'dk1',bg2:'lt2',tx2:'dk2',accent1:'accent1',accent2:'accent2',accent3:'accent3',accent4:'accent4',accent5:'accent5',accent6:'accent6',hlink:'hlink',folHlink:'folHlink'},ph:null};
function schemeHex(n){
 if(n==='phClr'&&ctxS.ph)return ctxS.ph;
 var k=ctxS.clrMap[n]||n;
 return theme.colors[k]||theme.colors[n]||(n==='bg1'||n==='lt1'?'FFFFFF':'000000');
}
// color elementi (srgbClr...) -> {c:'#rrggbb', a:alpha}
function clr(el){
 if(!el)return null;
 var n=el.localName,h;
 if(n==='srgbClr')h=at(el,'val','000000');
 else if(n==='schemeClr')h=schemeHex(at(el,'val','tx1'));
 else if(n==='sysClr')h=at(el,'lastClr','000000');
 else if(n==='prstClr')h=PRST[at(el,'val','black')]||'000000';
 else if(n==='scrgbClr')h=hex2(ai(el,'r',0)/100000*255)+hex2(ai(el,'g',0)/100000*255)+hex2(ai(el,'b',0)/100000*255);
 else if(n==='hslClr'){var rr=hsl2rgb(ai(el,'hue',0)/21600000,ai(el,'sat',0)/100000,ai(el,'lum',0)/100000);h=hex2(rr[0])+hex2(rr[1])+hex2(rr[2]);}
 else return null;
 h=String(h).replace('#','');if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
 var r=parseInt(h.substr(0,2),16)||0,g=parseInt(h.substr(2,2),16)||0,b=parseInt(h.substr(4,2),16)||0,a=1;
 kids(el).forEach(function(m){
  var v=ai(m,'val',0)/100000,mn=m.localName,hsl;
  if(mn==='alpha')a=v;else if(mn==='alphaMod')a*=v;else if(mn==='alphaOff')a+=v;
  else if(mn==='lumMod'||mn==='lumOff'||mn==='satMod'||mn==='sat'||mn==='lum'||mn==='hueMod'||mn==='hue'){
   hsl=rgb2hsl(r,g,b);
   if(mn==='lumMod')hsl[2]*=v;else if(mn==='lumOff')hsl[2]+=v;else if(mn==='satMod')hsl[1]*=v;else if(mn==='sat')hsl[1]=v;else if(mn==='lum')hsl[2]=v;else if(mn==='hueMod')hsl[0]=(hsl[0]*v)%1;else hsl[0]=v;
   hsl[1]=Math.max(0,Math.min(1,hsl[1]));hsl[2]=Math.max(0,Math.min(1,hsl[2]));
   var o=hsl2rgb(hsl[0],hsl[1],hsl[2]);r=o[0];g=o[1];b=o[2];
  }
  else if(mn==='tint'){r=lin2s(s2lin(r)*v+(1-v));g=lin2s(s2lin(g)*v+(1-v));b=lin2s(s2lin(b)*v+(1-v));}
  else if(mn==='shade'){r=lin2s(s2lin(r)*v);g=lin2s(s2lin(g)*v);b=lin2s(s2lin(b)*v);}
  else if(mn==='comp'){var h2=rgb2hsl(r,g,b);var o2=hsl2rgb((h2[0]+0.5)%1,h2[1],h2[2]);r=o2[0];g=o2[1];b=o2[2];}
  else if(mn==='inv'){r=255-r;g=255-g;b=255-b;}
  else if(mn==='gray'){var y=0.3*r+0.59*g+0.11*b;r=g=b=y;}
 });
 return {c:'#'+hex2(r)+hex2(g)+hex2(b),a:Math.max(0,Math.min(1,a))};
}
function cssColor(c){if(!c)return null;if(c.a>=0.999)return c.c;var x=hexToRgb(c.c);return 'rgba('+x[0]+','+x[1]+','+x[2]+','+num(c.a)+')';}
function hexToRgb(h){return [parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16)];}
function sch(n){return {c:'#'+schemeHex(n),a:1};}
function colorChild(e){var c=e?e.firstElementChild:null;while(c&&!/Clr$/.test(c.localName))c=c.nextElementSibling;return c;}

// ------------------------------------------------------------------ to'ldirish / chiziq
var defs,defN=0;
function uid(){return 'd'+(++defN);}
// natija: {t:'none'|'solid'|'grad'|'blip'|'patt', ...}
function parseFill(el,phc){
 if(!el)return null;
 var old=ctxS.ph;if(phc)ctxS.ph=phc;
 try{
  var n=el.localName;
  if(n==='noFill')return {t:'none'};
  if(n==='solidFill'){var c=clr(colorChild(el));return c?{t:'solid',c:c}:{t:'none'};}
  if(n==='gradFill'){
   var st=kids(kid(el,'gsLst'),'gs').map(function(g){return {p:ai(g,'pos',0)/1000,c:clr(colorChild(g))};}).filter(function(s){return s.c;});
   var lin=kid(el,'lin'),path=kid(el,'path');
   return {t:'grad',stops:st,ang:lin?ai(lin,'ang',0)/60000:90,path:path?at(path,'path','circle'):null,ftr:path?kid(path,'fillToRect'):null};
  }
  if(n==='blipFill'){var bl=kid(el,'blip');return {t:'blip',rid:bl?(bl.getAttributeNS(NS_R,'embed')||bl.getAttribute('r:embed')):null,tile:!!kid(el,'tile'),src:kid(el,'srcRect'),blip:bl};}
  if(n==='pattFill'){var f=clr(colorChild(kid(el,'fgClr'))),b=clr(colorChild(kid(el,'bgClr')));return {t:'solid',c:f&&b?mix(f,b,0.5):(f||b)};}
  if(n==='grpFill')return null;
  return null;
 }finally{ctxS.ph=old;}
}
function mix(a,b,t){var x=hexToRgb(a.c),y=hexToRgb(b.c);return {c:'#'+hex2(x[0]*t+y[0]*(1-t))+hex2(x[1]*t+y[1]*(1-t))+hex2(x[2]*t+y[2]*(1-t)),a:1};}
function fillFrom(spPr,style,rels){
 var f=null;
 if(spPr){
  var c=spPr.firstElementChild;
  while(c){var n=c.localName;if(n==='noFill'||n==='solidFill'||n==='gradFill'||n==='blipFill'||n==='pattFill'||n==='grpFill'){f=parseFill(c);if(n==='grpFill')f=null;break;}c=c.nextElementSibling;}
 }
 if(f)return f;
 if(spPr&&kid(spPr,'grpFill'))return null;
 var fr=kid(style,'fillRef');
 if(fr){var idx=ai(fr,'idx',0);if(idx===0)return {t:'none'};
  var lst=idx>=1001?theme.bgFill:theme.fill,el=lst[(idx>=1001?idx-1001:idx-1)];
  var pc=clr(colorChild(fr));
  if(el)return parseFill(el,pc?pc.c.replace('#',''):null)||null;}
 return null;
}
function parseLine(ln,phc){
 if(!ln)return null;
 var o={w:ai(ln,'w',null),dash:null,head:null,tail:null,cap:at(ln,'cap',null),fill:null,join:null};
 var c=ln.firstElementChild;
 while(c){var n=c.localName;
  if(n==='noFill'||n==='solidFill'||n==='gradFill'||n==='pattFill'){o.fill=parseFill(c,phc);}
  else if(n==='prstDash')o.dash=at(c,'val',null);
  else if(n==='custDash'){o.dash='dash';}
  else if(n==='headEnd')o.head=at(c,'type','none')==='none'?null:{t:at(c,'type'),w:at(c,'w','med'),l:at(c,'len','med')};
  else if(n==='tailEnd')o.tail=at(c,'type','none')==='none'?null:{t:at(c,'type'),w:at(c,'w','med'),l:at(c,'len','med')};
  else if(n==='round'||n==='bevel'||n==='miter')o.join=n;
  c=c.nextElementSibling;}
 return o;
}
function lineFrom(spPr,style){
 var own=spPr?parseLine(kid(spPr,'ln')):null,base=null,lr=kid(style,'lnRef');
 if(lr){var idx=ai(lr,'idx',0);if(idx>0&&theme.line[idx-1]){var pc=clr(colorChild(lr));base=parseLine(theme.line[idx-1],pc?pc.c.replace('#',''):null);}
  else if(idx===0)base={w:0,fill:{t:'none'}};}
 if(!own)return base;
 if(!base)return own;
 return {w:own.w!==null?own.w:base.w,dash:own.dash||base.dash,head:own.head||base.head,tail:own.tail||base.tail,cap:own.cap||base.cap,fill:own.fill||base.fill,join:own.join||base.join};
}
function shadowFrom(spPr,style){
 var ef=spPr?kid(spPr,'effectLst'):null;
 if(!ef){var er=kid(style,'effectRef');if(er){var idx=ai(er,'idx',0),e=theme.effect[idx-1];if(e){var pc=clr(colorChild(er));ctxS.ph=pc?pc.c.replace('#',''):null;ef=kid(e,'effectLst');var r=shadowOf(ef);ctxS.ph=null;return r;}}return null;}
 return shadowOf(ef);
}
function shadowOf(ef){
 var s=kid(ef,'outerShdw');if(!s)return null;
 var c=clr(colorChild(s)),b=ai(s,'blurRad',0)/EMU,d=ai(s,'dist',0)/EMU,dir=ai(s,'dir',0)/60000*Math.PI/180;
 if(!c)return null;
 return {x:num(Math.cos(dir)*d),y:num(Math.sin(dir)*d),b:num(b),c:c};
}
function fillSvg(f,w,h,rels,slidePath){
 if(!f||f.t==='none')return 'none';
 if(f.t==='solid')return cssColor(f.c)||'none';
 var id=uid();
 if(f.t==='grad'){
  if(!f.stops.length)return 'none';
  var st=f.stops.map(function(s){return '<stop offset="'+num(s.p)+'%" stop-color="'+s.c.c+'" stop-opacity="'+num(s.c.a)+'"/>';}).join('');
  if(f.path){
   var l=0.5,t=0.5;if(f.ftr){l=ai(f.ftr,'l',50000)/100000;t=ai(f.ftr,'t',50000)/100000;}
   defs.push('<radialGradient id="'+id+'" cx="'+num(l*100)+'%" cy="'+num(t*100)+'%" r="70%">'+st.split('').join('')+'</radialGradient>');
  }else{
   defs.push('<linearGradient id="'+id+'" gradientTransform="rotate('+num(f.ang)+',0.5,0.5)" x1="0" y1="0" x2="1" y2="0">'+st+'</linearGradient>');
  }
  return 'url(#'+id+')';
 }
 if(f.t==='blip'){
  var rel=rels&&rels[f.rid];if(!rel)return 'none';
  var url=mediaUrl(rel.target);
  defs.push('<pattern id="'+id+'" patternUnits="userSpaceOnUse" width="'+num(w)+'" height="'+num(h)+'"><image href="'+url+'" width="'+num(w)+'" height="'+num(h)+'" preserveAspectRatio="none"/></pattern>');
  return 'url(#'+id+')';
 }
 return 'none';
}

// ------------------------------------------------------------------ geometriya
function guides(av){var o={};kids(av,'gd').forEach(function(g){var m=/val\s+(-?\d+)/.exec(at(g,'fmla',''));if(m)o[at(g,'name')]=parseInt(m[1],10);});return o;}
function P(a){return a.join(' ');}
function presetPath(nm,w,h,g){
 function a(n,d){return g[n]!==undefined?g[n]:d;}
 var ss=Math.min(w,h),M='M',L='L',Z='Z';
 function poly(pts){return 'M'+pts.map(function(p){return num(p[0])+' '+num(p[1]);}).join(' L')+' Z';}
 function rr(r,tl,tr,br,bl){
  r=Math.max(0,r);
  return 'M'+(tl?r:0)+' 0 L'+(w-(tr?r:0))+' 0'+(tr?' Q'+w+' 0 '+w+' '+r:'')+' L'+w+' '+(h-(br?r:0))+(br?' Q'+w+' '+h+' '+(w-r)+' '+h:'')+' L'+(bl?r:0)+' '+h+(bl?' Q0 '+h+' 0 '+(h-r):'')+' L0 '+(tl?r:0)+(tl?' Q0 0 '+r+' 0':'')+' Z';
 }
 function ell(cx,cy,rx,ry){return 'M'+(cx-rx)+' '+cy+' A'+rx+' '+ry+' 0 1 0 '+(cx+rx)+' '+cy+' A'+rx+' '+ry+' 0 1 0 '+(cx-rx)+' '+cy+' Z';}
 function star(n,ratio){
  var pts=[],cx=w/2,cy=h/2;
  for(var i=0;i<n*2;i++){var ang=-Math.PI/2+i*Math.PI/n,rad=i%2?ratio:1;pts.push([cx+Math.cos(ang)*w/2*rad,cy+Math.sin(ang)*h/2*rad]);}
  return poly(pts);
 }
 switch(nm){
  case 'rect':case 'flowChartProcess':case 'flowChartAlternateProcess':case 'flowChartInternalStorage':case 'textBox':return 'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z';
  case 'roundRect':return rr(ss*a('adj',16667)/100000,1,1,1,1);
  case 'round1Rect':return rr(ss*a('adj',16667)/100000,0,1,0,0);
  case 'round2SameRect':return rr(ss*a('adj1',16667)/100000,1,1,0,0);
  case 'round2DiagRect':return rr(ss*a('adj1',16667)/100000,1,0,1,0);
  case 'snip1Rect':{var s1=ss*a('adj',16667)/100000;return poly([[0,0],[w-s1,0],[w,s1],[w,h],[0,h]]);}
  case 'snip2SameRect':{var s2=ss*a('adj1',16667)/100000;return poly([[s2,0],[w-s2,0],[w,s2],[w,h],[0,h],[0,s2]]);}
  case 'ellipse':case 'flowChartConnector':case 'flowChartSummingJunction':case 'flowChartOr':return ell(w/2,h/2,w/2,h/2);
  case 'flowChartTerminator':return rr(Math.min(w,h)/2,1,1,1,1);
  case 'triangle':case 'flowChartMerge':return nm==='flowChartMerge'?poly([[0,0],[w,0],[w/2,h]]):poly([[0,h],[w*a('adj',50000)/100000,0],[w,h]]);
  case 'flowChartExtract':return poly([[0,h],[w/2,0],[w,h]]);
  case 'rtTriangle':return poly([[0,0],[0,h],[w,h]]);
  case 'diamond':case 'flowChartDecision':return poly([[w/2,0],[w,h/2],[w/2,h],[0,h/2]]);
  case 'parallelogram':case 'flowChartData':{var o=ss*a('adj',25000)/100000;if(nm==='flowChartData')o=w*0.2;return poly([[o,0],[w,0],[w-o,h],[0,h]]);}
  case 'trapezoid':case 'flowChartManualOperation':{var t=ss*a('adj',25000)/100000;if(nm==='flowChartManualOperation')t=w*0.2;return poly([[t,0],[w-t,0],[w,h],[0,h]]);}
  case 'hexagon':{var hx=ss*a('adj',25000)/100000;return poly([[hx,0],[w-hx,0],[w,h/2],[w-hx,h],[hx,h],[0,h/2]]);}
  case 'octagon':{var oc=ss*a('adj',29289)/100000;return poly([[oc,0],[w-oc,0],[w,oc],[w,h-oc],[w-oc,h],[oc,h],[0,h-oc],[0,oc]]);}
  case 'pentagon':return poly([[w/2,0],[w,h*0.38],[w*0.81,h],[w*0.19,h],[0,h*0.38]]);
  case 'homePlate':{var hp=ss*a('adj',50000)/100000;return poly([[0,0],[w-hp,0],[w,h/2],[w-hp,h],[0,h]]);}
  case 'chevron':{var cv=ss*a('adj',50000)/100000;return poly([[0,0],[w-cv,0],[w,h/2],[w-cv,h],[0,h],[cv,h/2]]);}
  case 'rightArrow':{var ah=a('adj1',50000)/100000,al=ss*a('adj2',50000)/100000,y1=h*(1-ah)/2,y2=h-y1;return poly([[0,y1],[w-al,y1],[w-al,0],[w,h/2],[w-al,h],[w-al,y2],[0,y2]]);}
  case 'leftArrow':{var ah2=a('adj1',50000)/100000,al2=ss*a('adj2',50000)/100000,ya=h*(1-ah2)/2,yb=h-ya;return poly([[w,ya],[al2,ya],[al2,0],[0,h/2],[al2,h],[al2,yb],[w,yb]]);}
  case 'upArrow':{var ah3=a('adj1',50000)/100000,al3=ss*a('adj2',50000)/100000,xa=w*(1-ah3)/2,xb=w-xa;return poly([[xa,h],[xa,al3],[0,al3],[w/2,0],[w,al3],[xb,al3],[xb,h]]);}
  case 'downArrow':{var ah4=a('adj1',50000)/100000,al4=ss*a('adj2',50000)/100000,xc=w*(1-ah4)/2,xd=w-xc;return poly([[xc,0],[xc,h-al4],[0,h-al4],[w/2,h],[w,h-al4],[xd,h-al4],[xd,0]]);}
  case 'leftRightArrow':{var ah5=a('adj1',50000)/100000,al5=ss*a('adj2',50000)/100000,ye=h*(1-ah5)/2,yf=h-ye;return poly([[0,h/2],[al5,0],[al5,ye],[w-al5,ye],[w-al5,0],[w,h/2],[w-al5,h],[w-al5,yf],[al5,yf],[al5,h]]);}
  case 'star4':return star(4,a('adj',12500)/50000*1.0+0);
  case 'star5':return star(5,0.382);
  case 'star6':return star(6,0.577);
  case 'star8':return star(8,0.765);
  case 'star10':return star(10,0.8);
  case 'star12':return star(12,0.85);
  case 'plus':case 'mathPlus':{var pl=ss*a('adj',25000)/100000;return poly([[pl,0],[w-pl,0],[w-pl,pl],[w,pl],[w,h-pl],[w-pl,h-pl],[w-pl,h],[pl,h],[pl,h-pl],[0,h-pl],[0,pl],[pl,pl]]);}
  case 'mathMinus':{var mm=h*0.25;return poly([[0,h/2-mm/2],[w,h/2-mm/2],[w,h/2+mm/2],[0,h/2+mm/2]]);}
  case 'mathEqual':{var me=h*0.2;return poly([[0,h/2-me*1.6],[w,h/2-me*1.6],[w,h/2-me*0.6],[0,h/2-me*0.6]])+' '+poly([[0,h/2+me*0.6],[w,h/2+me*0.6],[w,h/2+me*1.6],[0,h/2+me*1.6]]);}
  case 'mathMultiply':return poly([[w*0.2,0],[w/2,h*0.3],[w*0.8,0],[w,h*0.2],[w*0.7,h/2],[w,h*0.8],[w*0.8,h],[w/2,h*0.7],[w*0.2,h],[0,h*0.8],[w*0.3,h/2],[0,h*0.2]]);
  case 'donut':{var dn=ss*a('adj',25000)/100000;return ell(w/2,h/2,w/2,h/2)+' '+ell(w/2,h/2,Math.max(1,w/2-dn),Math.max(1,h/2-dn));}
  case 'can':{var cd=h*a('adj',25000)/200000;return 'M0 '+cd+' A'+w/2+' '+cd+' 0 0 1 '+w+' '+cd+' L'+w+' '+(h-cd)+' A'+w/2+' '+cd+' 0 0 1 0 '+(h-cd)+' Z M0 '+cd+' A'+w/2+' '+cd+' 0 0 0 '+w+' '+cd;}
  case 'cube':{var cb=ss*a('adj',25000)/100000;return poly([[0,cb],[cb,0],[w,0],[w,h-cb],[w-cb,h],[0,h]])+' M0 '+cb+' L'+(w-cb)+' '+cb+' L'+(w-cb)+' '+h+' M'+(w-cb)+' '+cb+' L'+w+' 0';}
  case 'frame':{var fr=ss*a('adj1',12500)/100000;return 'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z M'+fr+' '+fr+' L'+fr+' '+(h-fr)+' L'+(w-fr)+' '+(h-fr)+' L'+(w-fr)+' '+fr+' Z';}
  case 'bevel':{var bv=ss*a('adj',12500)/100000;return 'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z M'+bv+' '+bv+' L'+(w-bv)+' '+bv+' L'+(w-bv)+' '+(h-bv)+' L'+bv+' '+(h-bv)+' Z';}
  case 'heart':return 'M'+w/2+' '+h+' C'+(-w*0.15)+' '+h*0.4+' '+w*0.2+' '+(-h*0.1)+' '+w/2+' '+h*0.28+' C'+w*0.8+' '+(-h*0.1)+' '+w*1.15+' '+h*0.4+' '+w/2+' '+h+' Z';
  case 'lightningBolt':return poly([[w*0.38,0],[w*0.72,0],[w*0.52,h*0.36],[w*0.86,h*0.36],[w*0.18,h],[w*0.4,h*0.55],[w*0.12,h*0.55]]);
  case 'moon':return 'M'+w*0.7+' 0 A'+w*0.7+' '+h/2+' 0 1 0 '+w*0.7+' '+h+' A'+w*0.4+' '+h*0.42+' 0 1 1 '+w*0.7+' 0 Z';
  case 'sun':return ell(w/2,h/2,w*0.25,h*0.25)+' '+star(12,0.55);
  case 'cloud':return 'M'+w*0.2+' '+h*0.85+' C'+(-w*0.05)+' '+h*0.85+' '+(-w*0.02)+' '+h*0.45+' '+w*0.18+' '+h*0.5+' C'+w*0.12+' '+h*0.1+' '+w*0.45+' '+h*0.05+' '+w*0.5+' '+h*0.25+' C'+w*0.6+' '+(-h*0.02)+' '+w*0.9+' '+h*0.1+' '+w*0.82+' '+h*0.42+' C'+w*1.08+' '+h*0.4+' '+w*1.05+' '+h*0.88+' '+w*0.8+' '+h*0.85+' Z';
  case 'smileyFace':return ell(w/2,h/2,w/2,h/2)+' '+ell(w*0.35,h*0.38,w*0.05,h*0.07)+' '+ell(w*0.65,h*0.38,w*0.05,h*0.07)+' M'+w*0.25+' '+h*0.62+' Q'+w/2+' '+h*0.88+' '+w*0.75+' '+h*0.62;
  case 'wedgeRectCallout':case 'wedgeRoundRectCallout':case 'wedgeEllipseCallout':{
   var tx=w/2+w*a('adj1',-20833)/100000,ty=h/2+h*a('adj2',62500)/100000;
   var base=nm==='wedgeEllipseCallout'?ell(w/2,h/2,w/2,h/2):(nm==='wedgeRoundRectCallout'?rr(ss/6,1,1,1,1):'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z');
   return base+' '+poly([[w*0.35,h*0.5],[w*0.55,h*0.5],[tx,ty]]);}
  case 'leftBracket':return 'M'+w+' 0 Q0 0 0 '+h*0.15+' L0 '+h*0.85+' Q0 '+h+' '+w+' '+h;
  case 'rightBracket':return 'M0 0 Q'+w+' 0 '+w+' '+h*0.15+' L'+w+' '+h*0.85+' Q'+w+' '+h+' 0 '+h;
  case 'leftBrace':return 'M'+w+' 0 Q'+w/2+' 0 '+w/2+' '+h*0.15+' L'+w/2+' '+h*0.4+' Q'+w/2+' '+h/2+' 0 '+h/2+' Q'+w/2+' '+h/2+' '+w/2+' '+h*0.6+' L'+w/2+' '+h*0.85+' Q'+w/2+' '+h+' '+w+' '+h;
  case 'rightBrace':return 'M0 0 Q'+w/2+' 0 '+w/2+' '+h*0.15+' L'+w/2+' '+h*0.4+' Q'+w/2+' '+h/2+' '+w+' '+h/2+' Q'+w/2+' '+h/2+' '+w/2+' '+h*0.6+' L'+w/2+' '+h*0.85+' Q'+w/2+' '+h+' 0 '+h;
  case 'line':case 'straightConnector1':return 'M0 0 L'+w+' '+h;
  case 'bentConnector2':return 'M0 0 L'+w+' 0 L'+w+' '+h;
  case 'bentConnector3':{var bx=w*a('adj1',50000)/100000;return 'M0 0 L'+bx+' 0 L'+bx+' '+h+' L'+w+' '+h;}
  case 'bentConnector4':{var b1=w*a('adj1',50000)/100000,b2=h*a('adj2',50000)/100000;return 'M0 0 L'+b1+' 0 L'+b1+' '+b2+' L'+w+' '+b2+' L'+w+' '+h;}
  case 'bentConnector5':return 'M0 0 L'+w*0.25+' 0 L'+w*0.25+' '+h/2+' L'+w*0.75+' '+h/2+' L'+w*0.75+' '+h+' L'+w+' '+h;
  case 'curvedConnector2':return 'M0 0 Q'+w+' 0 '+w+' '+h;
  case 'curvedConnector3':case 'curvedConnector4':case 'curvedConnector5':return 'M0 0 C'+w/2+' 0 '+w/2+' '+h+' '+w+' '+h;
  case 'arc':return 'M'+w/2+' 0 A'+w/2+' '+h/2+' 0 0 1 '+w+' '+h/2;
  case 'blockArc':return 'M0 '+h+' A'+w/2+' '+h+' 0 0 1 '+w+' '+h+' L'+(w-w*0.25)+' '+h+' A'+w*0.25+' '+h*0.5+' 0 0 0 '+w*0.25+' '+h+' Z';
  case 'flowChartPredefinedProcess':return 'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z M'+w*0.1+' 0 L'+w*0.1+' '+h+' M'+w*0.9+' 0 L'+w*0.9+' '+h;
  case 'flowChartDocument':return 'M0 0 L'+w+' 0 L'+w+' '+h*0.85+' C'+w*0.7+' '+h*0.7+' '+w*0.3+' '+h*1.1+' 0 '+h*0.9+' Z';
  case 'flowChartPreparation':return poly([[w*0.2,0],[w*0.8,0],[w,h/2],[w*0.8,h],[w*0.2,h],[0,h/2]]);
  case 'flowChartDelay':return 'M0 0 L'+w/2+' 0 A'+w/2+' '+h/2+' 0 0 1 '+w/2+' '+h+' L0 '+h+' Z';
  case 'uturnArrow':case 'curvedRightArrow':case 'curvedLeftArrow':case 'bentArrow':return 'M0 '+h+' L0 '+h*0.4+' Q0 0 '+w*0.4+' 0 L'+w*0.65+' 0 L'+w*0.65+' '+(-h*0.0)+' L'+w+' '+h*0.25+' L'+w*0.65+' '+h*0.5+' L'+w*0.65+' '+h*0.35+' L'+w*0.4+' '+h*0.35+' Q'+w*0.3+' '+h*0.35+' '+w*0.3+' '+h*0.5+' L'+w*0.3+' '+h+' Z';
  default:return 'M0 0 L'+w+' 0 L'+w+' '+h+' L0 '+h+' Z';
 }
}
// custGeom -> path
function custPath(cg,w,h){
 var out=[];
 kids(kid(cg,'pathLst'),'path').forEach(function(p){
  var pw=ai(p,'w',0),ph=ai(p,'h',0),sx=pw>0?w/pw:1,sy=ph>0?h/ph:1,d='',fill=at(p,'fill','norm'),stroke=at(p,'stroke','1')!=='0'&&at(p,'stroke','1')!=='false';
  function pt(e){var q=kid(e,'pt');return [ai(q,'x',0)*sx,ai(q,'y',0)*sy];}
  function pts(e){return kids(e,'pt').map(function(q){return [ai(q,'x',0)*sx,ai(q,'y',0)*sy];});}
  var cur=[0,0];
  kids(p).forEach(function(c){
   var n=c.localName;
   if(n==='moveTo'){var a=pt(c);d+='M'+num(a[0])+' '+num(a[1])+' ';cur=a;}
   else if(n==='lnTo'){var b=pt(c);d+='L'+num(b[0])+' '+num(b[1])+' ';cur=b;}
   else if(n==='cubicBezTo'){var q=pts(c);if(q.length>=3){d+='C'+q.map(function(z){return num(z[0])+' '+num(z[1]);}).join(' ')+' ';cur=q[2];}}
   else if(n==='quadBezTo'){var q2=pts(c);if(q2.length>=2){d+='Q'+q2.map(function(z){return num(z[0])+' '+num(z[1]);}).join(' ')+' ';cur=q2[1];}}
   else if(n==='arcTo'){
    var wr=ai(c,'wR',0)*sx,hr=ai(c,'hR',0)*sy,st=ai(c,'stAng',0)/60000*Math.PI/180,sw=ai(c,'swAng',0)/60000*Math.PI/180;
    if(wr>0&&hr>0){
     var cx=cur[0]-wr*Math.cos(st),cy=cur[1]-hr*Math.sin(st),en=st+sw,ex=cx+wr*Math.cos(en),ey=cy+hr*Math.sin(en);
     d+='A'+num(wr)+' '+num(hr)+' 0 '+(Math.abs(sw)>Math.PI?1:0)+' '+(sw>0?1:0)+' '+num(ex)+' '+num(ey)+' ';cur=[ex,ey];}
   }
   else if(n==='close')d+='Z ';
  });
  out.push({d:d,fill:fill,stroke:stroke});
 });
 return out;
}

// ------------------------------------------------------------------ matn uslubi
function newPP(){return {algn:null,marL:null,indent:null,lnPct:null,lnPts:null,bfPct:null,bfPts:null,afPct:null,afPts:null,bu:null,buClr:null,buFont:null,buSz:null,r:{}};}
function clonePP(p){var o={};for(var k in p)o[k]=p[k];o.r=Object.assign({},p.r);return o;}
function mergeR(r,e){
 if(!e)return;
 if(e.hasAttribute('sz'))r.sz=ai(e,'sz',r.sz);
 if(e.hasAttribute('b'))r.b=at(e,'b')==='1'||at(e,'b')==='true';
 if(e.hasAttribute('i'))r.i=at(e,'i')==='1'||at(e,'i')==='true';
 if(e.hasAttribute('u'))r.u=at(e,'u')!=='none';
 if(e.hasAttribute('strike'))r.s=at(e,'strike')!=='noStrike';
 if(e.hasAttribute('cap'))r.cap=at(e,'cap');
 if(e.hasAttribute('baseline'))r.base=ai(e,'baseline',0);
 if(e.hasAttribute('spc'))r.spc=ai(e,'spc',0);
 kids(e).forEach(function(c){
  var n=c.localName;
  if(n==='solidFill'){var cc=clr(colorChild(c));if(cc)r.color=cc;}
  else if(n==='gradFill'){var f=parseFill(c);if(f&&f.stops&&f.stops[0])r.color=f.stops[0].c;}
  else if(n==='latin'){var tf=at(c,'typeface','');if(tf)r.font=tf;}
  else if(n==='ea'&&!r.font){var te=at(c,'typeface','');if(te&&te.charAt(0)!=='+')r.fontEa=te;}
  else if(n==='highlight'){var hc=clr(colorChild(c));if(hc)r.hl=hc;}
  else if(n==='hlinkClick'){r.link=c;}
 });
}
function mergeP(p,e){
 if(!e)return;
 if(e.hasAttribute('algn'))p.algn=at(e,'algn');
 if(e.hasAttribute('marL'))p.marL=ai(e,'marL',0);
 if(e.hasAttribute('indent'))p.indent=ai(e,'indent',0);
 kids(e).forEach(function(c){
  var n=c.localName,ch=kid(c,'spcPct'),cp=kid(c,'spcPts');
  if(n==='lnSpc'){if(ch){p.lnPct=ai(ch,'val',100000)/100000;p.lnPts=null;}else if(cp){p.lnPts=ai(cp,'val',0)/100;p.lnPct=null;}}
  else if(n==='spcBef'){if(ch){p.bfPct=ai(ch,'val',0)/100000;p.bfPts=null;}else if(cp){p.bfPts=ai(cp,'val',0)/100;p.bfPct=null;}}
  else if(n==='spcAft'){if(ch){p.afPct=ai(ch,'val',0)/100000;p.afPts=null;}else if(cp){p.afPts=ai(cp,'val',0)/100;p.afPct=null;}}
  else if(n==='buNone')p.bu={t:'none'};
  else if(n==='buChar')p.bu={t:'char',ch:at(c,'char','•')};
  else if(n==='buAutoNum')p.bu={t:'num',type:at(c,'type','arabicPeriod'),start:ai(c,'startAt',1)};
  else if(n==='buBlip')p.bu={t:'char',ch:'•'};
  else if(n==='buClr'){var cc=clr(colorChild(c));if(cc)p.buClr=cc;}
  else if(n==='buClrTx')p.buClr=null;
  else if(n==='buSzPct')p.buSz=ai(c,'val',100000)/100000;
  else if(n==='buFont')p.buFont=at(c,'typeface',null);
  else if(n==='defRPr')mergeR(p.r,c);
 });
}
function lvlEl(lst,l){return lst?kid(lst,'lvl'+(l+1)+'pPr'):null;}
var BUMAP={'§':'▪','Ø':'➢','ü':'✓','v':'❖','q':'❑','l':'●','n':'■','o':'□','·':'•','¨':'◻','w':'◆','u':'◆','Ø':'➢','à':'➔','è':'➔','þ':'☑','¡':'○','p':'■'};
function bulletText(bu,n){
 function roman(x,up){var m=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']],s='';m.forEach(function(p){while(x>=p[0]){s+=p[1];x-=p[0];}});return up?s:s.toLowerCase();}
 function alpha(x,up){var s='';while(x>0){x--;s=String.fromCharCode(97+x%26)+s;x=Math.floor(x/26);}return up?s.toUpperCase():s;}
 var t=bu.type,v;
 if(/^alphaLc/.test(t))v=alpha(n,false);else if(/^alphaUc/.test(t))v=alpha(n,true);else if(/^romanLc/.test(t))v=roman(n,false);else if(/^romanUc/.test(t))v=roman(n,true);else v=String(n);
 if(/ParenBoth/.test(t))return '('+v+')';if(/ParenR/.test(t))return v+')';if(/Period/.test(t))return v+'.';if(/Plain/.test(t))return v;return v+'.';
}
function fontFam(f){
 if(!f)return '';
 if(f==='+mj-lt')f=theme.major;else if(f==='+mn-lt')f=theme.minor;
 var n=f.replace(/'/g,'');
 var generic=/Times|Cambria|Georgia|Garamond|Book|Palatino|Serif|Century|Minion/i.test(n)&&!/Sans/i.test(n)?'serif':(/Courier|Consolas|Mono|Lucida Console/i.test(n)?'monospace':'sans-serif');
 var al=n==='Calibri'?",Carlito":n==='Calibri Light'?",Carlito":n==='Cambria'?",Caladea":n==='Arial'?",'Liberation Sans'":n==='Times New Roman'?",'Liberation Serif'":n==='Courier New'?",'Liberation Mono'":'';
 return "'"+n+"'"+al+','+generic;
}

// ------------------------------------------------------------------ shakl daraxti
function xfrmOf(spPr){
 var x=spPr?kid(spPr,'xfrm'):null;if(!x)return null;
 var off=kid(x,'off'),ext=kid(x,'ext'),cho=kid(x,'chOff'),che=kid(x,'chExt');
 return {x:ai(off,'x',0),y:ai(off,'y',0),w:ai(ext,'cx',0),h:ai(ext,'cy',0),rot:ai(x,'rot',0)/60000,fh:at(x,'flipH')==='1'||at(x,'flipH')==='true',fv:at(x,'flipV')==='1'||at(x,'flipV')==='true',
  cx:cho?ai(cho,'x',0):0,cy:cho?ai(cho,'y',0):0,cw:che?ai(che,'cx',0):0,ch:che?ai(che,'cy',0):0};
}
function phOf(nv){
 var nvPr=nv?kid(nv,'nvPr'):null,ph=nvPr?kid(nvPr,'ph'):null;
 if(!ph)return null;
 return {type:at(ph,'type','body'),idx:at(ph,'idx',null),sz:at(ph,'sz',null)};
}
function nvOf(sp){return kid(sp,'nvSpPr')||kid(sp,'nvPicPr')||kid(sp,'nvCxnSpPr')||kid(sp,'nvGraphicFramePr')||kid(sp,'nvGrpSpPr');}
function normType(t){if(t==='ctrTitle')return 'title';if(t==='subTitle'||t==='obj'||t==='chart'||t==='tbl'||t==='pic'||t==='media'||t==='clipArt'||t==='dgm'||t==='body')return 'body';return t;}
function findPh(root,ph){
 if(!root||!ph)return null;
 var tree=kid(kid(root,'cSld'),'spTree');if(!tree)return null;
 var cands=[];
 (function walk(e){kids(e).forEach(function(c){var n=c.localName;if(n==='sp'||n==='pic'||n==='graphicFrame'){var p=phOf(nvOf(c));if(p)cands.push({el:c,ph:p});}else if(n==='grpSp')walk(c);});})(tree);
 var i,c;
 if(ph.idx!==null&&ph.idx!==undefined)for(i=0;i<cands.length;i++){c=cands[i];if(c.ph.idx===ph.idx&&(normType(c.ph.type)===normType(ph.type)||true))return c.el;}
 for(i=0;i<cands.length;i++){c=cands[i];if(c.ph.type===ph.type)return c.el;}
 for(i=0;i<cands.length;i++){c=cands[i];if(normType(c.ph.type)===normType(ph.type))return c.el;}
 return null;
}
function spPrOf(el){return kid(el,'spPr');}

// slayd konteksti: {path, layoutRoot, masterRoot, rels}
function parseShapes(treeEl,S,out,opts){
 kids(treeEl).forEach(function(c){
  var n=c.localName;
  if(n==='AlternateContent'){
   var fb=kid(c,'Fallback'),ch=kid(c,'Choice'),use=fb||ch;
   if(use)parseShapes(use,S,out,opts);
   return;
  }
  if(n==='sp')out.push(parseSp(c,S,opts));
  else if(n==='pic')out.push(parsePic(c,S,opts));
  else if(n==='cxnSp')out.push(parseSp(c,S,opts,true));
  else if(n==='graphicFrame')out.push(parseFrame(c,S,opts));
  else if(n==='grpSp'){
   var gp=kid(c,'grpSpPr'),x=xfrmOf(gp),g={kind:'grp',x:x,ch:[]};
   parseShapes(c,S,g.ch,opts);out.push(g);
  }
 });
}
function inheritXfrm(el,S,own){
 if(own)return own;
 var ph=phOf(nvOf(el));if(!ph)return null;
 var l=findPh(S.layout,ph),lx=l?xfrmOf(spPrOf(l)):null;
 if(lx)return lx;
 var m=findPh(S.master,l?phOf(nvOf(l)):ph),mx=m?xfrmOf(spPrOf(m)):null;
 return mx;
}
function parseSp(sp,S,opts,isCxn){
 var spPr=kid(sp,'spPr'),style=kid(sp,'style'),nv=nvOf(sp),ph=phOf(nv);
 var o={kind:'sp',x:inheritXfrm(sp,S,xfrmOf(spPr)),ph:ph,name:at(kid(nv,'cNvPr'),'name','')};
 var layoutSp=ph?findPh(S.layout,ph):null,masterSp=ph?findPh(S.master,layoutSp?phOf(nvOf(layoutSp)):ph):null;
 var geomEl=spPr?(kid(spPr,'prstGeom')||kid(spPr,'custGeom')):null;
 if(!geomEl&&layoutSp)geomEl=kid(spPr0(layoutSp),'prstGeom')||kid(spPr0(layoutSp),'custGeom');
 if(!geomEl&&masterSp)geomEl=kid(spPr0(masterSp),'prstGeom')||kid(spPr0(masterSp),'custGeom');
 o.geom=geomEl;
 var fill=fillFrom(spPr,style),own=spPr&&(kid(spPr,'noFill')||kid(spPr,'solidFill')||kid(spPr,'gradFill')||kid(spPr,'blipFill')||kid(spPr,'pattFill'));
 if(!fill&&!own&&ph){
  [layoutSp,masterSp].forEach(function(p){if(!fill&&p){var f=fillFrom(spPr0(p),kid(p,'style'));if(f)fill=f;}});
 }
 o.fill=fill;
 var line=lineFrom(spPr,style);
 if(ph&&!(spPr&&kid(spPr,'ln'))){[layoutSp,masterSp].forEach(function(p){if(p&&!(line&&line.fill)){var l2=lineFrom(spPr0(p),kid(p,'style'));if(l2)line=l2;}});}
 o.ln=line;o.shadow=shadowFrom(spPr,style);
 o.cxn=!!isCxn;
 o.style=style;
 // matn
 var tb=kid(sp,'txBody');
 if(tb){o.tb=tb;o.layoutSp=layoutSp;o.masterSp=masterSp;}
 return o;
}
function spPr0(p){return kid(p,'spPr')||p;}
function parsePic(pic,S,opts){
 var spPr=kid(pic,'spPr'),bf=kid(pic,'blipFill'),bl=kid(bf,'blip'),rid=bl?(bl.getAttributeNS(NS_R,'embed')||bl.getAttribute('r:embed')):null;
 var rel=rid&&S.rels[rid];
 var o={kind:'pic',x:inheritXfrm(pic,S,xfrmOf(spPr)),src:rel?rel.target:null,crop:kid(bf,'srcRect'),geom:spPr?kid(spPr,'prstGeom'):null,ln:lineFrom(spPr,kid(pic,'style')),shadow:shadowFrom(spPr,kid(pic,'style')),name:at(kid(nvOf(pic),'cNvPr'),'name',''),descr:at(kid(nvOf(pic),'cNvPr'),'descr','')};
 if(bl){var am=kid(bl,'alphaModFix');if(am)o.opacity=ai(am,'amt',100000)/100000;if(kid(bl,'grayscl'))o.gray=true;var lum=kid(bl,'lum');if(lum){o.bright=ai(lum,'bright',0)/100000;o.contrast=ai(lum,'contrast',0)/100000;}}
 var vid=kid(kid(nvOf(pic),'nvPr'),'videoFile');if(vid)o.video=true;
 return o;
}
function parseFrame(fr,S,opts){
 var xf=kid(fr,'xfrm'),x=null;
 if(xf){var off=kid(xf,'off'),ext=kid(xf,'ext');x={x:ai(off,'x',0),y:ai(off,'y',0),w:ai(ext,'cx',0),h:ai(ext,'cy',0),rot:0,fh:false,fv:false};}
 if(!x)x=inheritXfrm(fr,S,null);
 var gd=kid(kid(fr,'graphic'),'graphicData'),uri=at(gd,'uri','');
 var o={kind:'frame',x:x,name:at(kid(nvOf(fr),'cNvPr'),'name','')};
 if(kid(gd,'tbl')){o.tbl=kid(gd,'tbl');}
 else if(kid(gd,'chart')){var ch=kid(gd,'chart'),rid=ch.getAttributeNS(NS_R,'id')||ch.getAttribute('r:id');var rel=S.rels[rid];if(rel)o.chart=rel.target;}
 else if(kid(gd,'relIds')){
  // SmartArt: tayyor chizma (dsp) bo'lsa shuni ishlatamiz
  var rl=Object.keys(S.rels).filter(function(k){return S.rels[k].type==='diagramDrawing';});
  var ri=kid(gd,'relIds'),dm=ri?(ri.getAttributeNS(NS_R,'dm')||ri.getAttribute('r:dm')):null;
  var drw=null;
  if(rl.length){drw=S.rels[rl[S.dgmI||0]];S.dgmI=(S.dgmI||0)+1;}
  if(drw)o.dgm=drw.target;
 }else if(kid(gd,'oleObj')){
  var pic=descs(gd,'pic')[0];if(pic){var po=parsePic(pic,S,opts);po.x=x||po.x;return po;}
 }
 return o;
}
// SmartArt chizmasi (dsp:drawing)
function parseDsp(path,S){
 var r=doc(path);if(!r)return [];
 var tree=kid(r,'spTree'),out=[];if(!tree)return out;
 var S2={path:path,rels:relsOf(path),layout:null,master:null};
 kids(tree,'sp').forEach(function(sp){
  var spPr=kid(sp,'spPr'),st=kid(sp,'style'),txX=kid(sp,'txXfrm');
  var o={kind:'sp',x:xfrmOf(spPr),geom:kid(spPr,'prstGeom')||kid(spPr,'custGeom'),fill:fillFrom(spPr,st),ln:lineFrom(spPr,st),shadow:null,style:st,name:''};
  var tb=kid(sp,'txBody');
  if(tb){o.tb=tb;if(txX){var tx=kid(txX,'off'),te=kid(txX,'ext');o.txBox={x:ai(tx,'x',0),y:ai(tx,'y',0),w:ai(te,'cx',0),h:ai(te,'cy',0)};}}
  out.push(o);
 });
 return out;
}

// ------------------------------------------------------------------ chizish
var cur; // joriy slayd konteksti
function transformCss(x){
 var t='';
 if(x.rot)t+='rotate('+num(x.rot)+'deg) ';
 if(x.fh||x.fv)t+='scale('+(x.fh?-1:1)+','+(x.fv?-1:1)+')';
 return t?'transform:'+t+';':'';
}
function boxCss(x){return 'left:'+num(px(x.x))+'px;top:'+num(px(x.y))+'px;width:'+num(Math.max(px(x.w),1))+'px;height:'+num(Math.max(px(x.h),1))+'px;';}
function dashArr(d,w){
 if(!d||d==='solid')return '';
 var u=Math.max(w,1),m={dash:[4,3],sysDash:[3,1],dot:[1,3],sysDot:[1,1],dashDot:[4,3,1,3],lgDash:[8,3],lgDashDot:[8,3,1,3],lgDashDotDot:[8,3,1,3,1,3],sysDashDot:[3,1,1,1],sysDashDotDot:[3,1,1,1,1,1]}[d]||[4,3];
 return m.map(function(v){return num(v*u);}).join(',');
}
function arrowMarker(kind,color,lw,end){
 var id=uid(),sz={sm:2,med:3,lg:5},wv=sz[kind.w]||3,lv=sz[kind.l]||3,mw=Math.max(lw,1);
 var body;
 if(kind.t==='oval')body='<circle cx="5" cy="5" r="4"/>';
 else if(kind.t==='diamond')body='<path d="M5 0 L10 5 L5 10 L0 5 Z"/>';
 else if(kind.t==='arrow'||kind.t==='stealth')body='<path d="M0 0 L10 5 L0 10 '+(kind.t==='stealth'?'L3 5 ':'')+'Z"/>';
 else body='<path d="M0 0 L10 5 L0 10 Z"/>';
 defs.push('<marker id="'+id+'" viewBox="0 0 10 10" refX="'+(kind.t==='oval'||kind.t==='diamond'?5:(end?9:1))+'" refY="5" markerUnits="userSpaceOnUse" markerWidth="'+num(mw*wv)+'" markerHeight="'+num(mw*lv)+'" orient="auto-start-reverse" fill="'+color+'">'+body+'</marker>');
 return id;
}
function shapeSvg(o,w,h,rels){
 if(!o.geom&&!o.fill&&!o.ln)return '';
 if((!o.fill||o.fill.t==='none')&&!(o.ln&&o.ln.fill&&o.ln.fill.t!=='none'))return '';
 var paths=[],gname=o.geom?at(o.geom,'prst','rect'):'rect';
 if(o.geom&&o.geom.localName==='custGeom'){
  paths=custPath(o.geom,w,h);
 }else{
  var g=guides(kid(o.geom,'avLst')),d=presetPath(gname,w,h,g);
  paths=[{d:d,fill:'norm',stroke:true}];
  if(/^(line|straightConnector1|bentConnector\d|curvedConnector\d|arc|leftBracket|rightBracket|leftBrace|rightBrace)$/.test(gname))paths[0].fill='none';
 }
 var fillS=fillSvg(o.fill,w,h,rels),ln=o.ln,stroke='none',sw=0,da='',mk='';
 if(ln&&ln.fill&&ln.fill.t!=='none'){
  var lc=ln.fill.t==='solid'?ln.fill.c:(ln.fill.stops&&ln.fill.stops[0]?ln.fill.stops[0].c:null);
  if(lc){stroke=cssColor(lc);sw=ln.w!==null&&ln.w!==undefined?ln.w/EMU:1;if(ln.w===0)sw=0.75;da=dashArr(ln.dash,sw);
   if(ln.head)mk+=' marker-start="url(#'+arrowMarker(ln.head,lc.c,sw,false)+')"';if(ln.tail)mk+=' marker-end="url(#'+arrowMarker(ln.tail,lc.c,sw,true)+')"';}
 }
 var out='';
 paths.forEach(function(p){
  var f=p.fill==='none'?'none':fillS;
  var s=p.stroke?stroke:'none';
  var rule=gname==='donut'||gname==='frame'||gname==='bevel'?' fill-rule="evenodd"':'';
  out+='<path d="'+p.d+'" fill="'+f+'"'+rule+' stroke="'+s+'" stroke-width="'+num(sw)+'"'+(da?' stroke-dasharray="'+da+'"':'')+(ln&&ln.cap==='rnd'?' stroke-linecap="round"':'')+(ln&&ln.join==='round'?' stroke-linejoin="round"':'')+mk+'/>';
 });
 return out;
}
function shadowCss(s){return s?'filter:drop-shadow('+s.x+'px '+s.y+'px '+Math.max(0,s.b/2)+'px '+cssColor(s.c)+');':'';}

function textRect(nm,w,h,g){
 function a(n,d){return g[n]!==undefined?g[n]:d;}
 var ss=Math.min(w,h),il;
 switch(nm){
  case 'ellipse':case 'flowChartConnector':il=w*0.14645;var ih=h*0.14645;return [il,ih,il,ih];
  case 'roundRect':il=ss*a('adj',16667)/100000*0.29289;return [il,il,il,il];
  case 'diamond':case 'flowChartDecision':return [w/4,h/4,w/4,h/4];
  case 'triangle':return [w/4,h/2,w/4,0];
  case 'chevron':il=ss*a('adj',50000)/100000;return [il,0,il,0];
  case 'homePlate':il=ss*a('adj',50000)/100000;return [0,0,il/2,0];
  case 'parallelogram':il=ss*a('adj',25000)/100000;return [il/2,0,il/2,0];
  case 'trapezoid':il=ss*a('adj',25000)/100000;return [il/3,h/3,il/3,0];
  case 'hexagon':il=ss*a('adj',25000)/100000;return [il/2,0,il/2,0];
  case 'octagon':il=ss*a('adj',29289)/100000;return [il/2,il/2,il/2,il/2];
  case 'rightArrow':{var ah=a('adj1',50000)/100000,al=ss*a('adj2',50000)/100000;return [0,h*(1-ah)/2,al/2,h*(1-ah)/2];}
  case 'leftArrow':{var ah2=a('adj1',50000)/100000,al2=ss*a('adj2',50000)/100000;return [al2/2,h*(1-ah2)/2,0,h*(1-ah2)/2];}
  case 'star5':return [w*0.2,h*0.2,w*0.2,h*0.1];
  case 'flowChartTerminator':return [w*0.1,h*0.1,w*0.1,h*0.1];
  case 'cloud':return [w*0.1,h*0.15,w*0.1,h*0.15];
 }
 return null;
}
// matn bloki
function textHtml(o,box,rels,fitInfo){
 var tb=o.tb;if(!tb)return '';
 var bp=kid(tb,'bodyPr'),lst=kid(tb,'lstStyle');
 var ph=o.ph,tkind=ph?(ph.type==='title'||ph.type==='ctrTitle'?'title':(ph.type==='dt'||ph.type==='ftr'||ph.type==='sldNum'?'other':'body')):null;
 var lstList=[];
 if(ph){
  if(o.masterSp)lstList.push(kid(kid(o.masterSp,'txBody'),'lstStyle'));
  if(o.layoutSp)lstList.push(kid(kid(o.layoutSp,'txBody'),'lstStyle'));
 }
 lstList.push(lst);
 // bodyPr: layout/master dan ham meros
 var bpList=[];
 if(ph){if(o.masterSp)bpList.push(kid(kid(o.masterSp,'txBody'),'bodyPr'));if(o.layoutSp)bpList.push(kid(kid(o.layoutSp,'txBody'),'bodyPr'));}
 bpList.push(bp);
 var B={l:91440,t:45720,r:91440,b:45720,anchor:'t',wrap:'square',vert:null,fs:1,fit:null,lnRed:0,upright:false};
 bpList.forEach(function(e){if(!e)return;
  if(e.hasAttribute('lIns'))B.l=ai(e,'lIns',B.l);if(e.hasAttribute('tIns'))B.t=ai(e,'tIns',B.t);if(e.hasAttribute('rIns'))B.r=ai(e,'rIns',B.r);if(e.hasAttribute('bIns'))B.b=ai(e,'bIns',B.b);
  if(e.hasAttribute('anchor'))B.anchor=at(e,'anchor');if(e.hasAttribute('wrap'))B.wrap=at(e,'wrap');if(e.hasAttribute('vert'))B.vert=at(e,'vert');
  var na=kid(e,'normAutofit');if(na){B.fit='norm';B.fs=ai(na,'fontScale',100000)/100000;B.lnRed=ai(na,'lnSpcReduction',0)/100000;B.fsGiven=na.hasAttribute('fontScale');}
  if(kid(e,'spAutoFit'))B.fit='sp';if(kid(e,'noAutofit'))B.fit=null;
 });
 // shrift defaultlari
 var fontRefColor=null,fr=o.style?kid(o.style,'fontRef'):null;
 if(fr){var fc=clr(colorChild(fr));if(fc)fontRefColor=fc;}
 var html='',nums={},first=true,paras=kids(tb,'p'),wBox=box.w-px(B.l+B.r);
 var prevLvl=0;
 paras.forEach(function(p){
  var pPr=kid(p,'pPr'),lvl=pPr?ai(pPr,'lvl',0):0,pp=newPP();
  pp.r={sz:1800,color:{c:'#000000',a:1}};
  // tx tizim ranglari: tx1
  pp.r.color=sch('tx1')||pp.r.color;
  if(fontRefColor)pp.r.color=fontRefColor;
  if(!ph){
   if(cur.presDefault)mergeP(pp,lvlEl(cur.presDefault,lvl));
  }else{
   if(ts0(tkind))mergeP(pp,lvlEl(ts0(tkind),lvl));
  }
  lstList.forEach(function(l){mergeP(pp,lvlEl(l,lvl));});
  if(o.baseColor)pp.r.color=o.baseColor;if(o.baseBold)pp.r.b=true;
  if(pPr)mergeP(pp,pPr);
  if(!pp.r.font)pp.r.font=(ph&&(ph.type==='title'||ph.type==='ctrTitle'))?'+mj-lt':'+mn-lt';
  if(pp.r.font==='+mn-lt'&&false)pp.r.font=theme.minor;
  // raqamlash
  var buTxt=null,buFont=null;
  if(pp.bu&&pp.bu.t==='char'){buTxt=pp.bu.ch;if(pp.buFont&&/Wingdings|Symbol/i.test(pp.buFont))buTxt=BUMAP[buTxt]||'•';else buFont=pp.buFont;}
  else if(pp.bu&&pp.bu.t==='num'){
   var k=lvl;
   if(nums[k]===undefined||(nums.start&&false))nums[k]=pp.bu.start-1;
   nums[k]++;buTxt=bulletText(pp.bu,nums[k]);
  }
  if(!pp.bu||pp.bu.t!=='num'){delete nums[lvl];}
  Object.keys(nums).forEach(function(k2){if(+k2>lvl)delete nums[k2];});
  // paragraf CSS
  var fs0=(pp.r.sz||1800)/100*4/3*B.fs;
  var css='margin:0;';
  var al=pp.algn;if(al==='ctr')css+='text-align:center;';else if(al==='r')css+='text-align:right;';else if(al==='just'||al==='dist')css+='text-align:justify;';else css+='text-align:left;';
  var marL=px(pp.marL||0),ind=px(pp.indent||0);
  css+='padding-left:'+num(marL)+'px;text-indent:'+num(ind)+'px;';
  var lh='';
  if(pp.lnPts!==null)lh='line-height:'+num(pp.lnPts*4/3*B.fs)+'px;';
  else if(pp.lnPct!==null&&Math.abs(pp.lnPct-1)>0.001)lh='line-height:'+num(Math.max(0.5,(pp.lnPct-B.lnRed))*1.2)+';';
  else if(B.lnRed)lh='line-height:'+num(1.2*(1-B.lnRed))+';';
  css+=lh;
  var bef=pp.bfPts!==null?pp.bfPts*4/3*B.fs:(pp.bfPct!==null?pp.bfPct*fs0*1.2:0),aft=pp.afPts!==null?pp.afPts*4/3*B.fs:(pp.afPct!==null?pp.afPct*fs0*1.2:0);
  if(!first&&bef)css+='margin-top:'+num(bef)+'px;';
  if(aft)css+='margin-bottom:'+num(aft)+'px;';
  var inner='',any=false;
  function runCss(r){
   var c='',sz=(r.sz||1800)/100*4/3*B.fs,fam=fontFam(r.font||pp.r.font);
   c+='font-size:'+num(sz)+'px;';
   if(fam)c+='font-family:'+fam+';';
   if(r.b)c+='font-weight:bold;';if(r.i)c+='font-style:italic;';
   var td=[];if(r.u)td.push('underline');if(r.s)td.push('line-through');if(td.length)c+='text-decoration:'+td.join(' ')+';';
   if(r.color)c+='color:'+cssColor(r.color)+';';
   if(r.hl)c+='background:'+cssColor(r.hl)+';';
   if(r.cap==='all')c+='text-transform:uppercase;';else if(r.cap==='small')c+='font-variant:small-caps;';
   if(r.base){c+='vertical-align:'+(r.base>0?'super':'sub')+';';c+='font-size:'+num(sz*0.66)+'px;';}
   if(r.spc)c+='letter-spacing:'+num(r.spc/100*4/3)+'px;';
   return c;
  }
  var runsEls=kids(p);
  var lastRun=null;
  runsEls.forEach(function(e){
   var n=e.localName;
   if(n==='r'||n==='fld'||n==='br'){
    var rr=Object.assign({},pp.r);
    var rpr=kid(e,'rPr');if(rpr)mergeR(rr,rpr);
    var txt='';
    if(n==='br'){inner+='<br>';any=true;lastRun=rr;return;}
    var te=kid(e,'t');txt=te?te.textContent:'';
    if(n==='fld'){var ft=at(e,'type','');if(/slidenum/i.test(ft))txt=String(cur.num);}
    if(txt==='')return;
    any=true;lastRun=rr;
    var tx=esc(txt).replace(/\v/g,'<br>');
    var link=rr.link,href=null;
    if(link){var lr=link.getAttributeNS(NS_R,'id')||link.getAttribute('r:id');var rel=rels[lr];if(rel)href=rel.target;if(at(link,'action','').indexOf('jump')>=0)href='#slide';}
    if(href){inner+='<span data-href="'+esc(href)+'" style="'+runCss(Object.assign({},rr,{u:true,color:sch('hlink')}))+'">'+tx+'</span>';}
    else inner+='<span style="'+runCss(rr)+'">'+tx+'</span>';
   }
  });
  var epr=kid(p,'endParaRPr'),er=Object.assign({},pp.r);if(epr)mergeR(er,epr);
  var fsLine=any&&lastRun?lastRun:er;
  if(!any){inner='<span style="font-size:'+num((er.sz||1800)/100*4/3*B.fs)+'px;'+(fontFam(er.font)?'font-family:'+fontFam(er.font)+';':'')+'">&#8203;</span>';}
  var bul='';
  if(buTxt&&any){
   var br=Object.assign({},pp.r);if(lastRun)br=Object.assign({},lastRun);
   var bsz=(br.sz||1800)/100*4/3*B.fs*(pp.buSz||1);
   var bcol=pp.buClr||br.color;
   var wb=ind<0?-ind:0;
   bul='<span style="display:inline-block;'+(wb?'min-width:'+num(wb)+'px;text-indent:0;':'')+'font-size:'+num(bsz)+'px;'+(bcol?'color:'+cssColor(bcol)+';':'')+(buFont?'font-family:\''+buFont+'\';':(pp.r.font?'font-family:'+fontFam(br.font||pp.r.font)+';':''))+'">'+esc(buTxt)+'</span>';
  }
  html+='<p style="'+css+'">'+bul+inner+'</p>';
  first=false;prevLvl=lvl;
 });
 function ts0(k){return cur.masterTx?kid(cur.masterTx,k+'Style'):null;}
 if(o.flow)return '<div class="tx" style="width:100%;white-space:pre-wrap;word-wrap:break-word;">'+html+'</div>';
 var jc={t:'flex-start',ctr:'center',b:'flex-end',just:'flex-start',dist:'flex-start'}[B.anchor]||'flex-start';
 var ws=B.wrap==='none'?'white-space:pre;':'white-space:pre-wrap;word-wrap:break-word;';
 var wm='';
 if(B.vert==='vert'||B.vert==='eaVert')wm='writing-mode:vertical-rl;';else if(B.vert==='vert270')wm='writing-mode:vertical-rl;transform:rotate(180deg);';
 var fitAttr=B.fit==='norm'?' data-fit="'+(B.fsGiven?'g':'a')+'"':'';
 return '<div class="tb"'+fitAttr+' style="position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;padding:'+num(px(B.t))+'px '+num(px(B.r))+'px '+num(px(B.b))+'px '+num(px(B.l))+'px;display:flex;flex-direction:column;justify-content:'+jc+';'+ws+wm+'"><div class="tx" style="width:100%;">'+html+'</div></div>';
}

function renderShape(o,rels){
 if(!o)return '';
 if(o.kind==='grp'){
  var x=o.x;if(!x)return '';
  var sx=x.cw?x.w/x.cw:1,sy=x.ch?x.h/x.ch:1;
  var inner=o.ch.map(function(c){return renderShape(c,rels);}).join('');
  return '<div style="position:absolute;'+boxCss(x)+transformCss(x)+'"><div style="position:absolute;left:0;top:0;width:'+num(px(x.cw||x.w))+'px;height:'+num(px(x.ch||x.h))+'px;transform-origin:0 0;transform:scale('+num(sx)+','+num(sy)+') translate('+num(-px(x.cx))+'px,'+num(-px(x.cy))+'px);">'+inner+'</div></div>';
 }
 var x=o.x;if(!x)return '';
 var w=px(x.w),h=px(x.h);
 if(o.kind==='pic'){
  if(!o.src)return '';
  var c=o.crop,l=c?ai(c,'l',0)/100000:0,t=c?ai(c,'t',0)/100000:0,r=c?ai(c,'r',0)/100000:0,b=c?ai(c,'b',0)/100000:0,vw=Math.max(0.01,1-l-r),vh=Math.max(0.01,1-t-b);
  var gn=o.geom?at(o.geom,'prst','rect'):'rect',rad='';
  if(gn==='ellipse')rad='border-radius:50%;';else if(gn==='roundRect'){var ad=guides(kid(o.geom,'avLst')).adj;rad='border-radius:'+num(Math.min(w,h)*(ad!==undefined?ad:16667)/100000)+'px;';}
  var fl='';if(o.gray)fl+='grayscale(1) ';if(o.bright||o.contrast)fl+='brightness('+num(1+(o.bright||0))+') contrast('+num(1+(o.contrast||0))+') ';
  var ext=/\.(emf|wmf)$/i.test(o.src);
  var img=ext?'<div style="position:absolute;inset:0;background:#eee;color:#888;display:flex;align-items:center;justify-content:center;font:12px sans-serif">[rasm: '+esc(o.src.split('.').pop().toUpperCase())+']</div>':
   '<img src="'+mediaUrl(o.src)+'" alt="'+esc(o.descr||'')+'" draggable="false" style="position:absolute;left:'+num(-l/vw*100)+'%;top:'+num(-t/vh*100)+'%;width:'+num(100/vw)+'%;height:'+num(100/vh)+'%;'+(fl?'filter:'+fl+';':'')+'">';
  var border='';if(o.ln&&o.ln.fill&&o.ln.fill.t==='solid'){border='box-shadow:inset 0 0 0 '+num((o.ln.w||12700)/EMU)+'px '+cssColor(o.ln.fill.c)+';';}
  return '<div style="position:absolute;'+boxCss(x)+transformCss(x)+(o.opacity!==undefined?'opacity:'+o.opacity+';':'')+shadowCss(o.shadow)+'"><div style="position:absolute;inset:0;overflow:hidden;'+rad+'">'+img+'</div>'+(border?'<div style="position:absolute;inset:0;'+rad+border+'"></div>':'')+'</div>';
 }
 if(o.kind==='frame'){
  if(o.tbl)return '<div style="position:absolute;'+boxCss(x)+'">'+renderTable(o.tbl,w,h,rels)+'</div>';
  if(o.chart){
   var svg='';try{svg=window.__renderChart?window.__renderChart(o.chart,w,h):'';}catch(e){svg='';}
   return '<div style="position:absolute;'+boxCss(x)+'">'+svg+'</div>';
  }
  if(o.dgm){
   var sh=parseDsp(o.dgm,cur);
   return '<div style="position:absolute;'+boxCss(x)+'">'+sh.map(function(s){return renderShape(s,relsOf(o.dgm));}).join('')+'</div>';
  }
  return '';
 }
 // sp / cxn
 var tw=Math.max(w,2),th=Math.max(h,2),gx=(tw-w)/2,gy=(th-h)/2;
 var svgInner='';
 var hasGeom=o.geom||o.fill||(o.ln&&o.ln.fill&&o.ln.fill.t!=='none');
 var dfs=defs;defs=[];
 if(hasGeom&&!(o.ph&&!o.fill&&!(o.ln&&o.ln.fill&&o.ln.fill.t!=='none')&&!o.geom)){svgInner=shapeSvg(o,w,h,rels);if(svgInner&&(gx||gy))svgInner='<g transform="translate('+num(gx)+','+num(gy)+')">'+svgInner+'</g>';}
 var dd=defs.join('');defs=dfs;
 var svg=svgInner?'<svg width="'+num(tw)+'" height="'+num(th)+'" viewBox="0 0 '+num(tw)+' '+num(th)+'" preserveAspectRatio="none" style="position:absolute;left:0;top:0;overflow:visible">'+(dd?'<defs>'+dd+'</defs>':'')+svgInner+'</svg>':'';
 var txt='';
 if(o.tb){
  if(o.txBox){
   // SmartArt: matn ramkasi alohida
   var tbx=o.txBox,inner=textHtml(o,{w:px(tbx.w),h:px(tbx.h)},rels);
   txt='<div style="position:absolute;left:'+num(px(tbx.x-x.x))+'px;top:'+num(px(tbx.y-x.y))+'px;width:'+num(px(tbx.w))+'px;height:'+num(px(tbx.h))+'px">'+inner+'</div>';
  }else{
   var tr=o.geom&&o.geom.localName==='prstGeom'?textRect(at(o.geom,'prst','rect'),w,h,guides(kid(o.geom,'avLst'))):null;
   if(tr){var iw=Math.max(1,w-tr[0]-tr[2]),ih2=Math.max(1,h-tr[1]-tr[3]);txt='<div style="position:absolute;left:'+num(tr[0])+'px;top:'+num(tr[1])+'px;width:'+num(iw)+'px;height:'+num(ih2)+'px">'+textHtml(o,{w:iw,h:ih2},rels)+'</div>';}
   else txt=textHtml(o,{w:w,h:h},rels);
  }
 }
 // matn aylanmasligi uchun flip faqat shaklga
 var flipCss='';
 var shapeFlip=(x.fh||x.fv)?'transform:scale('+(x.fh?-1:1)+','+(x.fv?-1:1)+');':'';
 var wrapStyle='position:absolute;'+boxCss(x)+(x.rot?'transform:rotate('+num(x.rot)+'deg);':'')+(o.shadow&&svgInner&&!o.cxn&&w>=2&&h>=2?shadowCss(o.shadow):'');
 return '<div class="sh" style="'+wrapStyle+'">'+(svg?'<div style="position:absolute;inset:0;'+shapeFlip+'">'+svg+'</div>':'')+txt+'</div>';
}

// jadval
var tblStyles=null;
function loadTblStyles(){
 tblStyles={};
 var r=doc('ppt/tableStyles.xml');if(!r)return;
 kids(r,'tblStyle').forEach(function(s){tblStyles[at(s,'styleId')]=s;});
}
function tcStyleOf(styleEl,part){
 var o={fill:null,b:null,color:null,bd:{}};if(!styleEl)return o;
 var p=kid(styleEl,part);if(!p)return o;
 var ts=kid(p,'tcTxStyle');
 if(ts){if(at(ts,'b','')==='on')o.b=true;var cc=colorChild(ts);if(cc){var c=clr(cc);if(c)o.color=c;}var fr=kid(ts,'fontRef');if(fr){var c2=clr(colorChild(fr));if(c2)o.color=c2;}}
 var tc=kid(p,'tcStyle');
 if(tc){
  var f=kid(tc,'fill');if(f){var sf=kid(f,'solidFill');if(sf){var c3=clr(colorChild(sf));if(c3)o.fill={t:'solid',c:c3};}}
  var fr2=kid(tc,'fillRef');if(fr2&&!o.fill){var c4=clr(colorChild(fr2));if(c4)o.fill={t:'solid',c:c4};}
  var bd=kid(tc,'tcBdr');
  if(bd)kids(bd).forEach(function(s){var ln=kid(s,'ln');if(ln){var pl=parseLine(ln);if(pl)o.bd[s.localName]=pl;}else{var lr=kid(s,'lnRef');if(lr){var cc2=clr(colorChild(lr));if(cc2)o.bd[s.localName]={w:12700,fill:{t:'solid',c:cc2}};}}});
 }
 return o;
}
function renderTable(tbl,w,h,rels){
 if(!tblStyles)loadTblStyles();
 var pr=kid(tbl,'tblPr'),sid=kid(pr,'tableStyleId'),style=sid?tblStyles[sid.textContent]:null;
 var firstRow=at(pr,'firstRow','0')==='1',bandRow=at(pr,'bandRow','0')==='1',firstCol=at(pr,'firstCol','0')==='1',lastRow=at(pr,'lastRow','0')==='1',lastCol=at(pr,'lastCol','0')==='1',bandCol=at(pr,'bandCol','0')==='1';
 var cols=kids(kid(tbl,'tblGrid'),'gridCol').map(function(c){return ai(c,'w',0);}),rows=kids(tbl,'tr');
 var tw=cols.reduce(function(a,b){return a+b;},0);
 var useDefault=!style&&sid;
 var whole=tcStyleOf(style,'wholeTbl'),b1=tcStyleOf(style,'band1H'),b2=tcStyleOf(style,'band2H'),fr=tcStyleOf(style,'firstRow'),lr=tcStyleOf(style,'lastRow'),fc=tcStyleOf(style,'firstCol'),lc=tcStyleOf(style,'lastCol');
 if(useDefault){ // Medium Style 2 - Accent 1 yaqinlashuvi
  var a1=sch('accent1'),lt=sch('lt1');
  var tint=a1?mix(a1,{c:'#ffffff',a:1},0.2):null,tint2=a1?mix(a1,{c:'#ffffff',a:1},0.4):null;
  whole={fill:tint?{t:'solid',c:tint}:null,b:null,color:null,bd:{left:{w:12700,fill:{t:'solid',c:lt}},right:{w:12700,fill:{t:'solid',c:lt}},top:{w:12700,fill:{t:'solid',c:lt}},bottom:{w:12700,fill:{t:'solid',c:lt}},insideH:{w:12700,fill:{t:'solid',c:lt}},insideV:{w:12700,fill:{t:'solid',c:lt}}}};
  b1={fill:tint2?{t:'solid',c:tint2}:null,bd:{}};fr={fill:a1?{t:'solid',c:a1}:null,b:true,color:lt,bd:{}};
 }
 var html='<table style="border-collapse:collapse;table-layout:fixed;width:'+num(px(tw))+'px;"><colgroup>'+cols.map(function(c){return '<col style="width:'+num(px(c))+'px">';}).join('')+'</colgroup>';
 var spanSkip={};
 rows.forEach(function(tr,ri){
  var rh=ai(tr,'h',0);
  html+='<tr style="height:'+num(px(rh))+'px">';
  var ci=0;
  kids(tr,'tc').forEach(function(tc){
   var key=ri+','+ci;
   var skip=at(tc,'hMerge','0')==='1'||at(tc,'vMerge','0')==='1';
   if(skip){ci++;return;}
   var gs=ai(tc,'gridSpan',1),rs=ai(tc,'rowSpan',1),pr2=kid(tc,'tcPr');
   var st={fill:whole.fill,b:whole.b,color:whole.color,bd:Object.assign({},whole.bd)};
   function ov(o){if(!o)return;if(o.fill)st.fill=o.fill;if(o.b!==null&&o.b!==undefined)st.b=o.b;if(o.color)st.color=o.color;for(var k in o.bd)st.bd[k]=o.bd[k];}
   if(bandRow){var dr=ri-(firstRow?1:0);if(dr>=0)ov(dr%2===0?b1:b2);}
   if(firstCol&&ci===0)ov(fc);if(lastCol&&ci+gs>=cols.length)ov(lc);
   if(lastRow&&ri===rows.length-1)ov(lr);
   if(firstRow&&ri===0)ov(fr);
   var fillO=pr2?parseFill(colorFillChild(pr2)):null;
   var f=fillO||st.fill;
   var css='padding:'+num(px(ai(pr2,'marT',45720)))+'px '+num(px(ai(pr2,'marR',91440)))+'px '+num(px(ai(pr2,'marB',45720)))+'px '+num(px(ai(pr2,'marL',91440)))+'px;vertical-align:'+({ctr:'middle',b:'bottom'}[at(pr2,'anchor','t')]||'top')+';overflow:hidden;';
   if(f&&f.t==='solid')css+='background:'+cssColor(f.c)+';';
   else if(f&&f.t==='grad'&&f.stops.length)css+='background:linear-gradient('+num(f.ang+90)+'deg,'+f.stops.map(function(s){return cssColor(s.c)+' '+num(s.p)+'%';}).join(',')+');';
   function bd(side,tag,inside){
    var ln=pr2?kid(pr2,'ln'+tag):null,b=ln?parseLine(ln):null;
    if(!b){b=st.bd[side]||st.bd[inside]||null;}
    if(b&&b.fill&&b.fill.t==='solid'&&(b.w===null||b.w>0)){return 'border-'+side+':'+Math.max(1,num((b.w||12700)/EMU))+'px solid '+cssColor(b.fill.c)+';';}
    return '';
   }
   css+=bd('left','L','insideV')+bd('right','R','insideV')+bd('top','T','insideH')+bd('bottom','B','insideH');
   // matn
   var fake={tb:kid(tc,'txBody'),ph:null,style:null,masterSp:null,layoutSp:null};
   var savedDef=cur.presDefault;
   var content='';
   var tcR={color:st.color,b:st.b};
   content=cellText(fake,tcR,rels);
   html+='<td'+(gs>1?' colspan="'+gs+'"':'')+(rs>1?' rowspan="'+rs+'"':'')+' style="'+css+'">'+content+'</td>';
   ci++;
  });
  html+='</tr>';
 });
 return html+'</table>';
}
function colorFillChild(pr){var c=pr.firstElementChild;while(c){var n=c.localName;if(n==='noFill'||n==='solidFill'||n==='gradFill'||n==='pattFill')return c;c=c.nextElementSibling;}return null;}
function cellText(o,tcR,rels){
 if(!o.tb)return '';
 return textHtml(Object.assign({},o,{flow:true,baseColor:tcR.color,baseBold:tcR.b}),{w:100,h:100},rels);
}

// ------------------------------------------------------------------ slaydlar
var slides=[],slideW=9144000,slideH=5143500,pres=null,presDefault=null;
function loadAll(){
 var pr=doc('ppt/presentation.xml');
 if(!pr)throw new Error('presentation.xml topilmadi');
 var sz=kid(pr,'sldSz');if(sz){slideW=ai(sz,'cx',slideW);slideH=ai(sz,'cy',slideH);}
 presDefault=kid(pr,'defaultTextStyle');
 var rels=relsOf('ppt/presentation.xml');
 kids(kid(pr,'sldIdLst'),'sldId').forEach(function(s){
  var rid=s.getAttributeNS(NS_R,'id')||s.getAttribute('r:id'),rel=rels[rid];if(rel&&D.parts[rel.target])slides.push({path:rel.target});
 });
 if(!slides.length)throw new Error('Slaydlar topilmadi');
 W=slideW/EMU;H=slideH/EMU;
}
function slideCtx(path){
 var rels=relsOf(path),layPath=null,notes=null;
 Object.keys(rels).forEach(function(k){if(rels[k].type==='slideLayout')layPath=rels[k].target;if(rels[k].type==='notesSlide')notes=rels[k].target;});
 var layout=layPath?doc(layPath):null,lrels=layPath?relsOf(layPath):{},masterPath=null;
 Object.keys(lrels).forEach(function(k){if(lrels[k].type==='slideMaster')masterPath=lrels[k].target;});
 var master=masterPath?doc(masterPath):null,mrels=masterPath?relsOf(masterPath):{},themePath=null;
 Object.keys(mrels).forEach(function(k){if(mrels[k].type==='theme')themePath=mrels[k].target;});
 return {path:path,rels:rels,layout:layout,layoutPath:layPath,lrels:lrels,master:master,masterPath:masterPath,mrels:mrels,themePath:themePath,notes:notes};
}
var themeLoaded={};
function setupTheme(S){
 if(S.themePath&&!themeLoaded[S.themePath]){theme={colors:{},major:'Calibri Light',minor:'Calibri',fill:[],line:[],effect:[],bgFill:[]};loadTheme(S.themePath);themeLoaded[S.themePath]=JSON.parse(JSON.stringify({colors:theme.colors,major:theme.major,minor:theme.minor}));themeLoaded[S.themePath].els={fill:theme.fill,line:theme.line,effect:theme.effect,bgFill:theme.bgFill};}
 else if(S.themePath){var t=themeLoaded[S.themePath];theme={colors:t.colors,major:t.major,minor:t.minor,fill:t.els.fill,line:t.els.line,effect:t.els.effect,bgFill:t.els.bgFill};}
 // rang xaritasi
 var cm=S.master?kid(S.master,'clrMap'):null;
 ctxS.clrMap={bg1:'lt1',tx1:'dk1',bg2:'lt2',tx2:'dk2',accent1:'accent1',accent2:'accent2',accent3:'accent3',accent4:'accent4',accent5:'accent5',accent6:'accent6',hlink:'hlink',folHlink:'folHlink'};
 if(cm)for(var i=0;i<cm.attributes.length;i++)ctxS.clrMap[cm.attributes[i].name]=cm.attributes[i].value;
 ctxS.ph=null;
}
function bgOf(S,slideRoot){
 var chain=[slideRoot,S.layout,S.master];
 for(var i=0;i<chain.length;i++){
  var r=chain[i];if(!r)continue;
  var bg=kid(kid(r,'cSld'),'bg');if(!bg)continue;
  var bp=kid(bg,'bgPr');
  if(bp){var f=parseFill(colorFillChild(bp)||bp.firstElementChild);if(f)return {f:f,rels:i===0?S.rels:(i===1?S.lrels:S.mrels)};}
  var br=kid(bg,'bgRef');
  if(br){var idx=ai(br,'idx',1001),pc=clr(colorChild(br));var el=theme.bgFill[idx-1001]||theme.fill[idx-1001];
   if(el){var f2=parseFill(el,pc?pc.c.replace('#',''):null);if(f2)return {f:f2,rels:S.mrels};}
   if(pc)return {f:{t:'solid',c:pc},rels:{}};}
 }
 return {f:{t:'solid',c:{c:'#ffffff',a:1}},rels:{}};
}
function renderSlide(i){
 var sl=slides[i],S=slideCtx(sl.path),root=doc(sl.path);
 setupTheme(S);
 var masterTx=S.master?kid(S.master,'txStyles'):null;
 cur={presDefault:presDefault,masterTx:masterTx,num:i+1,S:S};
 defs=[];
 var bg=bgOf(S,root),bgCss='';
 var bgDefs=defs;defs=[];
 var bgHtml='';
 if(bg.f&&bg.f.t==='solid')bgCss='background:'+cssColor(bg.f.c)+';';
 else if(bg.f&&bg.f.t==='grad'&&bg.f.stops.length&&!bg.f.path)bgCss='background:linear-gradient('+num(bg.f.ang+90)+'deg,'+bg.f.stops.map(function(s){return cssColor(s.c)+' '+num(s.p)+'%';}).join(',')+');';
 else if(bg.f&&bg.f.t==='grad'&&bg.f.stops.length)bgCss='background:radial-gradient(circle,'+bg.f.stops.map(function(s){return cssColor(s.c)+' '+num(s.p)+'%';}).join(',')+');';
 else if(bg.f&&bg.f.t==='blip'){var rel=bg.rels[bg.f.rid];if(rel)bgCss='background:url('+mediaUrl(rel.target)+') center/100% 100% no-repeat;';}
 var parts=[];
 function renderTree(rootEl,SC,rels,skipPh){
  var tree=kid(kid(rootEl,'cSld'),'spTree'),out=[];if(!tree)return '';
  var Sx={path:SC.path,rels:rels,layout:SC.layout,master:SC.master};
  parseShapes(tree,Sx,out,{});
  var filtered=skipPh?out.filter(function(o){return !(o.ph);}):out;
  return filtered.map(function(o){return renderShape(o,rels);}).join('');
 }
 var showMaster=at(root,'showMasterSp','1')!=='0',layShow=S.layout?at(S.layout,'showMasterSp','1')!=='0':true;
 var html='';
 if(S.master&&showMaster&&layShow){html+=renderTree(S.master,{path:S.masterPath,layout:null,master:null},S.mrels,true);}
 if(S.layout&&showMaster){html+=renderTree(S.layout,{path:S.layoutPath,layout:null,master:S.master},S.lrels,true);}
 html+=renderTree(root,S,S.rels,false);
 var hidden=root.getAttribute('show')==='0';
 var notes='';
 if(S.notes){var nr=doc(S.notes);if(nr){var ph=descs(nr,'sp').filter(function(sp){var p=phOf(nvOf(sp));return p&&p.type==='body';})[0];if(ph)notes=kids(kid(ph,'txBody'),'p').map(function(p){return descs(p,'t').map(function(t){return t.textContent;}).join('');}).join('\n');}}
 return {html:html,bg:bgCss,hidden:hidden,notes:notes};
}
function fitAll(scope){
 var tbs=scope.querySelectorAll('.tb[data-fit]');
 for(var i=0;i<tbs.length;i++){
  var tb=tbs[i];
  if(tb.getAttribute('data-fit')==='g')continue;
  var tx=tb.firstElementChild,cs=getComputedStyle(tb),inner=tb.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  if(!tx||tx.offsetHeight<=inner+1)continue;
  var f=1,els=tx.querySelectorAll('[style*="font-size"]'),base=[];
  for(var j=0;j<els.length;j++)base.push(parseFloat(els[j].style.fontSize));
  var ps=tx.querySelectorAll('p'),pb=[];
  for(var q=0;q<ps.length;q++)pb.push([parseFloat(ps[q].style.marginTop)||0,parseFloat(ps[q].style.marginBottom)||0]);
  while(f>0.35&&tx.offsetHeight>inner+1){
   f-=0.05;
   for(j=0;j<els.length;j++)els[j].style.fontSize=(base[j]*f).toFixed(2)+'px';
   for(q=0;q<ps.length;q++){if(pb[q][0])ps[q].style.marginTop=(pb[q][0]*f)+'px';if(pb[q][1])ps[q].style.marginBottom=(pb[q][1]*f)+'px';}
  }
 }
}


// ---- diagramma (excel.js dan ko'chirilgan; faqat kesh qiymatlari)
var CPAL=['#4472C4','#ED7D31','#A5A5A5','#FFC000','#5B9BD5','#70AD47','#264478','#9E480E','#636363','#997300'];
function refCells(f){return null;}
function formatValue(v,code){
 if(typeof v==='string')return v;
 if(v===null||v===undefined)return '';
 if(!code||code==='General')return String(parseFloat(Number(v).toPrecision(10)));
 var pct=/%/.test(code),dec=(/\.(0+)/.exec(code)||[,''])[1].length,x=pct?v*100:v,t=x.toFixed(dec);
 if(/#,##0/.test(code))t=t.replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 return t+(pct?'%':'');
}
function fillOf(sp){
 if(!sp)return null;var sf=kid(sp,'solidFill');if(!sf)return null;var c=clr(colorChild(sf));return c?c.c:null;
}
function seriesData(el){
 // el: c:val / c:cat / c:xVal ... ; qaytaradi [{v,t}]
 if(!el)return [];
 var ref=kid(el,'numRef')||kid(el,'strRef')||kid(el,'multiLvlStrRef'),lit=kid(el,'numLit')||kid(el,'strLit');
 if(ref){
  var f=kid(ref,'f'),live=f?refCells(f.textContent):null;
  if(live)return live.map(function(x){return x?{v:x.k==='n'?x.v:(x.k==='b'?(x.v?1:0):null),t:x.t}:{v:null,t:''};});
  var cache=kid(ref,'numCache')||kid(ref,'strCache')||kid(ref,'multiLvlStrCache');
  return cacheArr(cache);
 }
 return cacheArr(lit);
}
function cacheArr(c){
 if(!c)return [];
 var n=parseInt((kid(c,'ptCount')||{getAttribute:function(){return '0';}}).getAttribute('val')||'0',10),out=[],fc=kid(c,'formatCode');
 var code=fc?fc.textContent:'General';
 for(var i=0;i<n;i++)out.push({v:null,t:''});
 kids(c,'pt').forEach(function(p){var i=parseInt(p.getAttribute('idx'),10),vv=kid(p,'v'),tx=vv?vv.textContent:'',num=tx!==''&&isFinite(tx)?parseFloat(tx):null;out[i]={v:num,t:num!==null&&code&&code!=='General'?formatValue(num,code):tx};});
 return out;
}
function serName(ser,i){
 var tx=kid(ser,'tx');if(!tx)return 'Qator '+(i+1);
 var r=kid(tx,'strRef');if(r){var f=kid(r,'f'),live=f?refCells(f.textContent):null;if(live&&live[0])return live[0].t;var ca=cacheArr(kid(r,'strCache'));if(ca[0])return ca[0].t;}
 var v=kid(tx,'v');return v?v.textContent:'Qator '+(i+1);
}
function nice(min,max,n){
 if(max===min){max=min+1;}
 var span=max-min,step=Math.pow(10,Math.floor(Math.log10(span/n))),err=n/span*step;
 if(err<=.15)step*=10;else if(err<=.35)step*=5;else if(err<=.75)step*=2;
 var lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step,ticks=[];
 for(var v=lo;v<=hi+step/2;v+=step)ticks.push(parseFloat(v.toPrecision(12)));
 return {lo:lo,hi:hi,ticks:ticks};
}
function fnum(v){return Math.abs(v)>=1000?String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' '):String(parseFloat(v.toPrecision(6)));}
function titleOf(t){if(!t)return '';return descs(t,'t').map(function(x){return x.textContent;}).join('');}
function renderChart(path,W,H){
 var cd=X(D.parts[path]).documentElement,ch=kid(cd,'chart'),pa=kid(ch,'plotArea');
 var title=titleOf(kid(ch,'title')),legend=kid(ch,'legend'),lpos=legend?(kid(legend,'legendPos')||{getAttribute:function(){return 'r';}}).getAttribute('val'):null;
 var types=['barChart','bar3DChart','lineChart','line3DChart','areaChart','area3DChart','pieChart','pie3DChart','doughnutChart','scatterChart','radarChart','bubbleChart','stockChart'];
 var plot=null;for(var i=0;i<pa.children.length&&!plot;i++)if(types.indexOf(pa.children[i].localName)>=0)plot=pa.children[i];
 var svg=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Carlito,Calibri,Arial,sans-serif" font-size="11"><rect width="'+W+'" height="'+H+'" fill="#fff" stroke="#d0d0d0"/>'];
 if(!plot){svg.push('<text x="10" y="20" fill="#888">Diagramma turi qo\'llab-quvvatlanmaydi</text></svg>');return svg.join('');}
 var kind=plot.localName.replace('3D','').replace('Chart',''),sers=kids(plot,'ser');
 var data=sers.map(function(se,i){
  var col=fillOf(kid(se,'spPr'))||CPAL[i%CPAL.length];
  var lnc=null,sp=kid(se,'spPr');if(sp){var ln=kid(sp,'ln');lnc=fillOf(ln);}
  var dpts={};kids(se,'dPt').forEach(function(d){var ix=parseInt((kid(d,'idx')||{getAttribute:function(){return '0';}}).getAttribute('val')||'0',10);var c2=fillOf(kid(d,'spPr'));if(c2)dpts[ix]=c2;});
  var dl=kid(se,'dLbls')||kid(plot,'dLbls'),showVal=dl&&kid(dl,'showVal')&&kid(dl,'showVal').getAttribute('val')!=='0',showPct=dl&&kid(dl,'showPercent')&&kid(dl,'showPercent').getAttribute('val')==='1';
  return {name:serName(se,i),color:col,line:lnc||col,cat:seriesData(kid(se,'cat')||kid(se,'xVal')),val:seriesData(kid(se,'val')||kid(se,'yVal')),dpts:dpts,showVal:showVal,showPct:showPct,smooth:kid(se,'smooth')&&kid(se,'smooth').getAttribute('val')==='1'};
 });
 var top=title?28:8,bot=8,left=8,right=8;
 if(title)svg.push('<text x="'+W/2+'" y="19" text-anchor="middle" font-size="14" font-weight="bold" fill="#333">'+esc(title)+'</text>');
 var legendItems=(kind==='pie'||kind==='doughnut')&&data[0]?data[0].cat.map(function(c,i){return {name:c.t,color:(data[0].dpts[i]||CPAL[i%CPAL.length])};}):data.map(function(d){return {name:d.name,color:d.color};});
 if(legend&&legendItems.length){
  if(lpos==='r'||lpos==='tr'){var lw=0;legendItems.forEach(function(it){lw=Math.max(lw,it.name.length*6.2+22);});right=lw+8;
   legendItems.forEach(function(it,i){var y=top+10+i*16;svg.push('<rect x="'+(W-right+6)+'" y="'+(y-8)+'" width="10" height="10" fill="'+it.color+'"/><text x="'+(W-right+20)+'" y="'+y+'" fill="#444">'+esc(it.name)+'</text>');});}
  else{bot=24;var x=10,cx=0;var tot=0;legendItems.forEach(function(it){tot+=it.name.length*6.2+24;});x=Math.max(8,(W-tot)/2);
   legendItems.forEach(function(it){svg.push('<rect x="'+x+'" y="'+(H-17)+'" width="10" height="10" fill="'+it.color+'"/><text x="'+(x+14)+'" y="'+(H-8)+'" fill="#444">'+esc(it.name)+'</text>');x+=it.name.length*6.2+24;});}
 }
 var cat=data.length?(data.map(function(d){return d.cat;}).sort(function(a,b){return b.length-a.length;})[0]||[]):[];
 if(kind==='pie'||kind==='doughnut'){
  var d0=data[0]||{val:[]},vals=d0.val.map(function(x){return Math.max(0,x.v||0);}),tot2=vals.reduce(function(a,b){return a+b;},0)||1;
  var cx=left+(W-left-right)/2,cy=top+(H-top-bot)/2,R=Math.max(10,Math.min((W-left-right),(H-top-bot))/2-6),a0=-Math.PI/2;
  vals.forEach(function(v,i){
   var a1=a0+v/tot2*2*Math.PI,large=a1-a0>Math.PI?1:0,col=d0.dpts[i]||CPAL[i%CPAL.length];
   var x0=cx+R*Math.cos(a0),y0=cy+R*Math.sin(a0),x1=cx+R*Math.cos(a1),y1=cy+R*Math.sin(a1);
   if(v/tot2>=0.9999)svg.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="'+col+'"/>');
   else svg.push('<path d="M'+cx+','+cy+' L'+x0+','+y0+' A'+R+','+R+' 0 '+large+' 1 '+x1+','+y1+' Z" fill="'+col+'" stroke="#fff"/>');
   if(d0.showPct||d0.showVal){var am=(a0+a1)/2;svg.push('<text x="'+(cx+R*0.65*Math.cos(am))+'" y="'+(cy+R*0.65*Math.sin(am)+4)+'" text-anchor="middle" fill="#fff" font-weight="bold">'+(d0.showPct?Math.round(v/tot2*100)+'%':fnum(v))+'</text>');}
   a0=a1;});
  if(kind==='doughnut')svg.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+R*0.5+'" fill="#fff"/>');
  svg.push('</svg>');return svg.join('');
 }
 var isBar=kind==='bar',horiz=isBar&&(kid(plot,'barDir')||{getAttribute:function(){return 'col';}}).getAttribute('val')==='bar';
 var grouping=(kid(plot,'grouping')||{getAttribute:function(){return 'clustered';}}).getAttribute('val');
 var stacked=grouping==='stacked'||grouping==='percentStacked',pctSt=grouping==='percentStacked';
 var n=Math.max.apply(null,[cat.length].concat(data.map(function(d){return d.val.length;})));
 if(kind==='scatter'){
  var xs=[],ys=[];data.forEach(function(d){d.val.forEach(function(y,i){var xv=d.cat[i]&&d.cat[i].v!==null?d.cat[i].v:i+1;if(y.v!==null){xs.push(xv);ys.push(y.v);}});});
  if(!xs.length){svg.push('</svg>');return svg.join('');}
  var nx=nice(Math.min.apply(null,xs),Math.max.apply(null,xs),6),ny=nice(Math.min.apply(null,ys),Math.max.apply(null,ys),5);
  var pl=left+44,pr=W-right,pt2=top,pb=H-bot-22;
  var sx=function(v){return pl+(v-nx.lo)/(nx.hi-nx.lo)*(pr-pl);},sy=function(v){return pb-(v-ny.lo)/(ny.hi-ny.lo)*(pb-pt2);};
  ny.ticks.forEach(function(t){svg.push('<line x1="'+pl+'" x2="'+pr+'" y1="'+sy(t)+'" y2="'+sy(t)+'" stroke="#e3e3e3"/><text x="'+(pl-4)+'" y="'+(sy(t)+4)+'" text-anchor="end" fill="#555">'+fnum(t)+'</text>');});
  nx.ticks.forEach(function(t){svg.push('<text x="'+sx(t)+'" y="'+(pb+14)+'" text-anchor="middle" fill="#555">'+fnum(t)+'</text>');});
  svg.push('<line x1="'+pl+'" x2="'+pr+'" y1="'+pb+'" y2="'+pb+'" stroke="#999"/><line x1="'+pl+'" x2="'+pl+'" y1="'+pt2+'" y2="'+pb+'" stroke="#999"/>');
  data.forEach(function(d){var pts=[];d.val.forEach(function(y,i){if(y.v===null)return;var xv=d.cat[i]&&d.cat[i].v!==null?d.cat[i].v:i+1;pts.push([sx(xv),sy(y.v)]);});
   var hasLine=(kid(plot,'scatterStyle')||{getAttribute:function(){return '';}}).getAttribute('val')==='lineMarker'&&false;
   pts.forEach(function(p){svg.push('<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.5" fill="'+d.color+'"/>');});});
  svg.push('</svg>');return svg.join('');
 }
 // o'qlar (bar/line/area)
 var mn=0,mx=0,sums=[];
 for(var k=0;k<n;k++){var pos=0,neg=0;data.forEach(function(d){var v=d.val[k]&&d.val[k].v;if(v===null||v===undefined)return;if(stacked){if(v>=0)pos+=v;else neg+=v;}else{if(v>mx)mx=v;if(v<mn)mn=v;}});if(stacked){mx=Math.max(mx,pos);mn=Math.min(mn,neg);}}
 if(pctSt){mn=0;mx=100;}
 if(kind==='line'){var allv=[];data.forEach(function(d){d.val.forEach(function(x){if(x.v!==null)allv.push(x.v);});});if(allv.length){mn=Math.min(mn,Math.min.apply(null,allv));if(mn>0)mn=Math.min.apply(null,allv)*0.9>0?Math.min.apply(null,allv)-(Math.max.apply(null,allv)-Math.min.apply(null,allv))*0.1:0;}}
 var ax=nice(mn,mx||1,5);
 var pl2=left+(horiz?Math.max(40,cat.reduce(function(m,c){return Math.max(m,c.t.length*6);},0)+8):44),pr2=W-right,pt3=top,pb2=H-bot-(horiz?18:22);
 if(pr2-pl2<20||pb2-pt3<20){svg.push('</svg>');return svg.join('');}
 var W2=pr2-pl2,H2=pb2-pt3;
 var vpos=function(v){return horiz?pl2+(v-ax.lo)/(ax.hi-ax.lo)*W2:pb2-(v-ax.lo)/(ax.hi-ax.lo)*H2;};
 ax.ticks.forEach(function(t){
  if(horiz)svg.push('<line y1="'+pt3+'" y2="'+pb2+'" x1="'+vpos(t)+'" x2="'+vpos(t)+'" stroke="#e3e3e3"/><text x="'+vpos(t)+'" y="'+(pb2+13)+'" text-anchor="middle" fill="#555">'+fnum(t)+(pctSt?'%':'')+'</text>');
  else svg.push('<line x1="'+pl2+'" x2="'+pr2+'" y1="'+vpos(t)+'" y2="'+vpos(t)+'" stroke="#e3e3e3"/><text x="'+(pl2-5)+'" y="'+(vpos(t)+4)+'" text-anchor="end" fill="#555">'+fnum(t)+(pctSt?'%':'')+'</text>');
 });
 var slot=(horiz?H2:W2)/Math.max(n,1);
 var every=Math.max(1,Math.ceil((horiz?14:Math.max(...cat.map(function(c){return c.t.length*6+6;}),20))/slot));
 for(k=0;k<n;k++){
  var lab=(cat[k]&&cat[k].t)||String(k+1),c0=(horiz?pt3:pl2)+slot*(k+0.5);
  if(k%every)continue;
  if(horiz)svg.push('<text x="'+(pl2-5)+'" y="'+(pt3+slot*(horiz?(n-1-k):k)+slot/2+4)+'" text-anchor="end" fill="#555">'+esc(lab)+'</text>');
  else svg.push('<text x="'+c0+'" y="'+(pb2+14)+'" text-anchor="middle" fill="#555">'+esc(lab.length>14?lab.substr(0,13)+'…':lab)+'</text>');
 }
 svg.push(horiz?'<line x1="'+vpos(0)+'" x2="'+vpos(0)+'" y1="'+pt3+'" y2="'+pb2+'" stroke="#999"/>':'<line x1="'+pl2+'" x2="'+pr2+'" y1="'+vpos(0)+'" y2="'+vpos(0)+'" stroke="#999"/>');
 var gap=slot*0.2,nser=stacked?1:data.length,bw=(slot-gap*2)/nser,acc=[];
 for(k=0;k<n;k++)acc.push({p:0,n:0,t:0});
 if(pctSt)for(k=0;k<n;k++)data.forEach(function(d){var v=d.val[k]&&d.val[k].v;if(v)acc[k].t+=Math.abs(v);});
 data.forEach(function(d,si){
  var pts=[];
  for(var k2=0;k2<n;k2++){
   var v=d.val[k2]&&d.val[k2].v;if(v===null||v===undefined){pts.push(null);continue;}
   var sv=pctSt&&acc[k2].t?v/acc[k2].t*100:v,base,end,col=d.dpts[k2]||d.color;
   if(stacked){if(sv>=0){base=acc[k2].p;acc[k2].p+=sv;end=acc[k2].p;}else{base=acc[k2].n;acc[k2].n+=sv;end=acc[k2].n;}}else{base=0;end=sv;}
   if(isBar){
    var off=(horiz?pt3:pl2)+slot*(horiz?(n-1-k2):k2)+gap+bw*(stacked?0:si);
    if(horiz){var xa=vpos(base),xb=vpos(end);svg.push('<rect x="'+Math.min(xa,xb)+'" y="'+off+'" width="'+Math.abs(xb-xa)+'" height="'+bw+'" fill="'+col+'"/>');
     if(d.showVal)svg.push('<text x="'+(Math.max(xa,xb)+3)+'" y="'+(off+bw/2+4)+'" fill="#444">'+fnum(v)+'</text>');}
    else{var ya=vpos(base),yb=vpos(end);svg.push('<rect x="'+off+'" y="'+Math.min(ya,yb)+'" width="'+bw+'" height="'+Math.abs(yb-ya)+'" fill="'+col+'"/>');
     if(d.showVal)svg.push('<text x="'+(off+bw/2)+'" y="'+(Math.min(ya,yb)-3)+'" text-anchor="middle" fill="#444">'+fnum(v)+'</text>');}
   }else{pts.push([(pl2)+slot*(k2+0.5),vpos(end),vpos(base),v]);continue;}
   pts.push(null);
  }
  if(!isBar){
   var seg=pts.filter(Boolean);
   if(kind==='area'){if(seg.length){var dpath='M'+seg[0][0]+','+seg[0][2]+' '+seg.map(function(p){return 'L'+p[0]+','+p[1];}).join(' ')+' L'+seg[seg.length-1][0]+','+seg[seg.length-1][2]+' Z';svg.push('<path d="'+dpath+'" fill="'+d.color+'" fill-opacity="0.75"/>');}}
   else{svg.push('<polyline fill="none" stroke="'+d.line+'" stroke-width="2.2" points="'+seg.map(function(p){return p[0]+','+p[1];}).join(' ')+'"/>');
    seg.forEach(function(p){svg.push('<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" fill="'+d.color+'"/>');if(d.showVal)svg.push('<text x="'+p[0]+'" y="'+(p[1]-6)+'" text-anchor="middle" fill="#444">'+fnum(p[3])+'</text>');});}
  }
 });
 svg.push('</svg>');return svg.join('');
}

window.__renderChart=function(path,w,h){CPAL=['accent1','accent2','accent3','accent4','accent5','accent6'].map(function(n){return '#'+schemeHex(n);}).concat(['#264478','#9E480E','#636363','#997300']);return renderChart(path,w,h);};
// ------------------------------------------------------------------ ko'rinish
var W=0,H=0;
var rendered={};
function slideEl(i){
 var r=rendered[i];if(!r){r=rendered[i]=renderSlide(i);}
 return '<div class="cv" style="width:'+num(W)+'px;height:'+num(H)+'px;'+r.bg+'">'+r.html+'</div>';
}
var scale=1;
function layout(){
 var avail=Math.min(window.innerWidth,document.documentElement.clientWidth||window.innerWidth)-20;
 scale=Math.max(0.1,avail/W);
 var fr=document.querySelectorAll('.fr');
 for(var i=0;i<fr.length;i++){fr[i].style.width=num(W*scale)+'px';fr[i].style.height=num(H*scale)+'px';var cv=fr[i].firstElementChild;if(cv)cv.style.transform='scale('+scale+')';}
}
var io=null;
function mount(i){
 var fr=document.getElementById('s'+i);if(!fr||fr.getAttribute('data-m'))return;
 fr.setAttribute('data-m','1');
 fr.innerHTML=slideEl(i);
 var cv=fr.firstElementChild;cv.style.transform='scale('+scale+')';
 fitAll(cv);
}
function build(){
 var h='';
 for(var i=0;i<slides.length;i++)h+='<div class="sw"><div class="num">'+(i+1)+'</div><div class="fr" id="s'+i+'" data-i="'+i+'"></div></div>';
 document.getElementById('list').innerHTML=h;
 layout();
 io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)mount(parseInt(e.target.getAttribute('data-i'),10));});},{rootMargin:'800px 0px'});
 var frs=document.querySelectorAll('.fr');for(var k=0;k<frs.length;k++)io.observe(frs[k]);
}
window.addEventListener('resize',function(){layout();});
// taqdimot
var pi=0,showNotes=false;
function pshow(i){
 pi=Math.max(0,Math.min(slides.length-1,i));
 var pv=document.getElementById('pv'),box=document.getElementById('pbox');
 var r=rendered[pi]||(rendered[pi]=renderSlide(pi));
 var sc=Math.min(window.innerWidth/W,(window.innerHeight-(showNotes?140:0))/H);
 box.style.width=num(W*sc)+'px';box.style.height=num(H*sc)+'px';
 box.innerHTML='<div class="cv" style="width:'+num(W)+'px;height:'+num(H)+'px;transform:scale('+sc+');'+r.bg+'">'+r.html+'</div>';
 fitAll(box);
 document.getElementById('pcount').textContent=(pi+1)+' / '+slides.length;
 var nt=document.getElementById('pnotes');nt.style.display=showNotes?'block':'none';nt.textContent=r.notes||'(izoh yoʼq)';
 post('slide',pi);
}
window.present=function(i){document.getElementById('pv').style.display='flex';pshow(i||0);post('present','1');};
window.closePresent=function(){var pv=document.getElementById('pv');var was=pv.style.display!=='none';pv.style.display='none';return was;};
window.isPresent=function(){return document.getElementById('pv').style.display!=='none';};
window.toggleNotes=function(){showNotes=!showNotes;if(window.isPresent())pshow(pi);else{var l=document.getElementById('list');l.classList.toggle('shownotes',showNotes);refreshNotes();}};
function refreshNotes(){
 var wr=document.querySelectorAll('.sw');
 for(var i=0;i<wr.length;i++){var n=wr[i].querySelector('.nt');if(!showNotes){if(n)n.remove();continue;}
  var r=rendered[i]||(rendered[i]=renderSlide(i));
  if(!n){n=document.createElement('div');n.className='nt';wr[i].appendChild(n);}n.textContent=r.notes||'';n.style.display=r.notes?'block':'none';}
}
window.slideCount=function(){return slides.length;};
document.addEventListener('click',function(e){
 var t=e.target;
 while(t&&t!==document.body){
  if(t.getAttribute&&t.getAttribute('data-href')){var h=t.getAttribute('data-href');if(h!=='#slide')post('link',h);e.preventDefault();return;}
  t=t.parentNode;
 }
 var pv=document.getElementById('pv');
 if(pv.style.display!=='none'){
  if(e.target.id==='pclose'||e.target.id==='pnbtn'){return;}
  var x=e.clientX/window.innerWidth;if(x<0.3)pshow(pi-1);else pshow(pi+1);return;
 }
 var fr=e.target.closest?e.target.closest('.fr'):null;
 if(fr)window.present(parseInt(fr.getAttribute('data-i'),10));
});
document.getElementById('pclose').addEventListener('click',function(e){e.stopPropagation();window.closePresent();post('present','0');});
document.getElementById('pnbtn').addEventListener('click',function(e){e.stopPropagation();window.toggleNotes();});
(function(){
 var sx=0,sy=0;
 document.getElementById('pv').addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
 document.getElementById('pv').addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){e.preventDefault();pshow(dx<0?pi+1:pi-1);}},{passive:false});
})();
try{
 loadAll();build();post('ready',slides.length);
}catch(e){post('error',String(e&&e.message||e));document.getElementById('list').innerHTML='<div style="padding:20px;font:14px sans-serif">Xatolik: '+esc(String(e&&e.message||e))+'</div>';}
})();
