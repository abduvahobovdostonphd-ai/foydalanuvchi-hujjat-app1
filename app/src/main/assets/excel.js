(function(){
'use strict';
var D=window.XDATA||{parts:{}};
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
var P=new DOMParser();
function X(s){return P.parseFromString(s,'application/xml');}
function kids(el,n){var o=[];if(!el)return o;for(var c=el.firstElementChild;c;c=c.nextElementSibling)if(c.localName===n)o.push(c);return o;}
function kid(el,n){if(!el)return null;for(var c=el.firstElementChild;c;c=c.nextElementSibling)if(c.localName===n)return c;return null;}
function at(el,n,d){if(!el)return d;var v=el.getAttribute(n);return v===null?d:v;}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function c2n(s){var n=0;for(var i=0;i<s.length;i++)n=n*26+(s.charCodeAt(i)-64);return n;}
function n2c(n){var s='';while(n>0){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
function pref(a1){var m=/^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(a1);if(!m)return null;return {c:c2n(m[1].toUpperCase()),r:parseInt(m[2],10)};}
function rname(r,c){return n2c(c)+r;}

// ------------------------------------------------------------ rang
var THEME_ORDER=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'];
var themeCols={};
(function(){
 var t=D.parts['xl/theme/theme1.xml'];
 var def=['FFFFFF','000000','EEECE1','1F497D','4F81BD','C0504D','9BBB59','8064A2','4BACC6','F79646','0000FF','800080'];
 THEME_ORDER.forEach(function(k,i){themeCols[i]=def[i];});
 if(!t)return;
 try{var d=X(t),cs=d.getElementsByTagNameNS('*','clrScheme')[0];
  THEME_ORDER.forEach(function(k,i){var e=kid(cs,k);if(!e)return;var c=e.firstElementChild;if(!c)return;
   themeCols[i]=c.localName==='sysClr'?(c.getAttribute('lastClr')||'000000'):(c.getAttribute('val')||'000000');});
 }catch(e){}
})();
var IDX=['000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','800000','008000','000080','808000','800080','008080','C0C0C0','808080','9999FF','993366','FFFFCC','CCFFFF','660066','FF8080','0066CC','CCCCFF','000080','FF00FF','FFFF00','00FFFF','800080','800000','008080','0000FF','00CCFF','CCFFFF','CCFFCC','FFFF99','99CCFF','FF99CC','CC99FF','FFCC99','3366FF','33CCCC','99CC00','FFCC00','FF9900','FF6600','666699','969696','003366','339966','003300','333300','993300','993366','333399','333333'];
function tint(hex,t){
 var r=parseInt(hex.substr(0,2),16)/255,g=parseInt(hex.substr(2,2),16)/255,b=parseInt(hex.substr(4,2),16)/255;
 var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0;
 if(mx!==mn){var d=mx-mn;s=l>0.5?d/(2-mx-mn):d/(mx+mn);
  if(mx===r)h=(g-b)/d+(g<b?6:0);else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h/=6;}
 l=t<0?l*(1+t):l*(1-t)+t;
 function f(p,q,tt){if(tt<0)tt+=1;if(tt>1)tt-=1;if(tt<1/6)return p+(q-p)*6*tt;if(tt<1/2)return q;if(tt<2/3)return p+(q-p)*(2/3-tt)*6;return p;}
 var rr,gg,bb;
 if(s===0){rr=gg=bb=l;}else{var q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;rr=f(p,q,h+1/3);gg=f(p,q,h);bb=f(p,q,h-1/3);}
 function x(v){var s2=Math.round(Math.max(0,Math.min(1,v))*255).toString(16);return s2.length<2?'0'+s2:s2;}
 return x(rr)+x(gg)+x(bb);
}
function colorOf(el){
 if(!el)return null;
 var rgb=el.getAttribute('rgb');
 if(rgb)return '#'+rgb.substr(rgb.length-6);
 var th=el.getAttribute('theme');
 if(th!==null){var base=themeCols[parseInt(th,10)]||'000000',t=parseFloat(el.getAttribute('tint')||'0');return '#'+(t?tint(base,t):base);}
 var ix=el.getAttribute('indexed');
 if(ix!==null){var i=parseInt(ix,10);if(i===64)return null;return '#'+(IDX[i]||'000000');}
 return null;
}

// ------------------------------------------------------------ uslublar
var BUILTIN={0:'General',1:'0',2:'0.00',3:'#,##0',4:'#,##0.00',9:'0%',10:'0.00%',11:'0.00E+00',12:'# ?/?',13:'# ??/??',14:'m/d/yyyy',15:'d-mmm-yy',16:'d-mmm',17:'mmm-yy',18:'h:mm AM/PM',19:'h:mm:ss AM/PM',20:'h:mm',21:'h:mm:ss',22:'m/d/yyyy h:mm',37:'#,##0 ;(#,##0)',38:'#,##0 ;[Red](#,##0)',39:'#,##0.00;(#,##0.00)',40:'#,##0.00;[Red](#,##0.00)',41:'#,##0 ;(#,##0)',42:'#,##0 ;(#,##0)',43:'#,##0.00 ;(#,##0.00)',44:'#,##0.00 ;(#,##0.00)',45:'mm:ss',46:'[h]:mm:ss',47:'mm:ss.0',48:'##0.0E+0',49:'@'};
var S={fonts:[],fills:[],borders:[],xfs:[],numFmts:{},doc:null,root:null};
function loadStyles(){
 var t=D.parts['xl/styles.xml'];
 if(!t){S.fonts=[{sz:11,name:'Calibri'}];S.fills=[{},{}];S.borders=[{}];S.xfs=[{numFmtId:0,fontId:0,fillId:0,borderId:0}];return;}
 var d=X(t);S.doc=d;var root=d.documentElement;S.root=root;
 var nf=kid(root,'numFmts');kids(nf,'numFmt').forEach(function(n){S.numFmts[n.getAttribute('numFmtId')]=n.getAttribute('formatCode');});
 S.fonts=kids(kid(root,'fonts'),'font').map(parseFont);
 S.fills=kids(kid(root,'fills'),'fill').map(parseFill);
 S.borders=kids(kid(root,'borders'),'border').map(parseBorder);
 S.xfs=kids(kid(root,'cellXfs'),'xf').map(parseXf);
 S.dxfs=kids(kid(root,'dxfs'),'dxf').map(parseDxf);
 if(!S.xfs.length)S.xfs=[{numFmtId:0,fontId:0,fillId:0,borderId:0}];
 if(!S.fonts.length)S.fonts=[{sz:11,name:'Calibri'}];
}
function parseFont(f){
 var o={};
 var b=kid(f,'b');if(b)o.b=at(b,'val','1')!=='0'&&at(b,'val','1')!=='false';
 var i=kid(f,'i');if(i)o.i=at(i,'val','1')!=='0'&&at(i,'val','1')!=='false';
 var u=kid(f,'u');if(u)o.u=at(u,'val','single')!=='none';
 var s=kid(f,'strike');if(s)o.s=at(s,'val','1')!=='0';
 var sz=kid(f,'sz');if(sz)o.sz=parseFloat(at(sz,'val','11'));
 var c=kid(f,'color');if(c)o.color=colorOf(c);
 var n=kid(f,'name');if(n)o.name=at(n,'val','Calibri');
 var va=kid(f,'vertAlign');if(va)o.va=at(va,'val','');
 return o;
}
function parseFill(f){
 var p=kid(f,'patternFill');
 if(p){var t=at(p,'patternType','none');if(t==='none')return {};
  var fg=colorOf(kid(p,'fgColor')),bg=colorOf(kid(p,'bgColor'));
  if(t==='solid')return {bg:fg||bg};
  if(t==='gray125'||t==='gray0625')return {};
  return {bg:fg||bg};}
 var g=kid(f,'gradientFill');
 if(g){var st=kids(g,'stop')[0];if(st)return {bg:colorOf(kid(st,'color'))};}
 return {};
}
function parseBorder(b){
 var o={};
 ['left','right','top','bottom'].forEach(function(k){var e=kid(b,k);if(e&&e.getAttribute('style'))o[k]={st:e.getAttribute('style'),color:colorOf(kid(e,'color'))||'#000000'};});
 return o;
}
function parseDxf(d){
 var o={},f=kid(d,'font');
 if(f){var pf=parseFont(f);if(pf.color)o.color=pf.color;if(pf.b)o.b=true;if(pf.i)o.i=true;if(pf.u)o.u=true;if(pf.s)o.s=true;}
 var fl=kid(d,'fill'),p=fl?kid(fl,'patternFill'):null;
 if(p){var bg=colorOf(kid(p,'bgColor'))||colorOf(kid(p,'fgColor'));if(bg)o.bg=bg;}
 var b=kid(d,'border');if(b){o.bd=parseBorder(b);}
 var nf=kid(d,'numFmt');if(nf)o.fmt=nf.getAttribute('formatCode');
 return o;
}
function parseXf(x){
 var o={numFmtId:parseInt(at(x,'numFmtId','0'),10),fontId:parseInt(at(x,'fontId','0'),10),fillId:parseInt(at(x,'fillId','0'),10),borderId:parseInt(at(x,'borderId','0'),10)};
 var a=kid(x,'alignment');
 if(a){o.h=a.getAttribute('horizontal')||'';o.v=a.getAttribute('vertical')||'';o.wrap=a.getAttribute('wrapText')==='1'||a.getAttribute('wrapText')==='true';o.indent=parseInt(a.getAttribute('indent')||'0',10);}
 return o;
}
function fmtCode(xf){var id=xf.numFmtId;return S.numFmts[id]!==undefined?S.numFmts[id]:(BUILTIN[id]!==undefined?BUILTIN[id]:'General');}
var BORDER_PX={thin:1,hair:1,medium:2,dashed:1,dotted:1,thick:3,double:3,mediumDashed:2,dashDot:1,mediumDashDot:2,dashDotDot:1,slantDashDot:2,mediumDashDotDot:2};
function bcss(b){
 if(!b)return '';
 var w=BORDER_PX[b.st]||1,st=(b.st==='dashed'||b.st==='mediumDashed'||b.st==='dashDot'||b.st==='dashDotDot')?'dashed':(b.st==='dotted'||b.st==='hair')?'dotted':(b.st==='double'?'double':'solid');
 return w+'px '+st+' '+b.color;
}
var cssCache={},cssRules=[];
function xfClass(i){
 if(cssCache[i]!==undefined)return cssCache[i];
 var xf=S.xfs[i]||S.xfs[0],f=S.fonts[xf.fontId]||S.fonts[0]||{},fl=S.fills[xf.fillId]||{},bd=S.borders[xf.borderId]||{};
 var c='';
 c+='font-family:'+(f.name?"'"+f.name+"',":'')+'Carlito,Calibri,Roboto,Arial,sans-serif;';
 c+='font-size:'+(f.sz||11)+'pt;';
 if(f.b)c+='font-weight:bold;';
 if(f.i)c+='font-style:italic;';
 var td=[];if(f.u)td.push('underline');if(f.s)td.push('line-through');if(td.length)c+='text-decoration:'+td.join(' ')+';';
 c+='color:'+(f.color||'#000000')+';';
 if(fl.bg)c+='background-color:'+fl.bg+';';
 ['left','right','top','bottom'].forEach(function(k){if(bd[k])c+='border-'+k+':'+bcss(bd[k])+';';});
 if(xf.h&&xf.h!=='general')c+='text-align:'+(xf.h==='centerContinuous'?'center':xf.h==='fill'?'left':xf.h)+';';
 if(xf.v)c+='vertical-align:'+(xf.v==='center'?'middle':xf.v)+';';
 if(xf.wrap)c+='white-space:normal;word-wrap:break-word;';
 if(xf.indent)c+='padding-left:'+(xf.indent*9+3)+'px;';
 var name='x'+i;cssRules.push('#g td.'+name+'{'+c+'}');cssCache[i]=name;return name;
}
window.__x={S:S};

// ------------------------------------------------------------ raqam formatlari
var date1904=false;
var MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
var DAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function pad(n,w){var s=String(n);while(s.length<w)s='0'+s;return s;}
function genNum(v){
 if(!isFinite(v))return String(v);
 if(v===0)return '0';
 var a=Math.abs(v);
 if(a>=1e11||a<1e-9){var e=v.toExponential(5).replace(/\.?0+e/,'e');return e.replace('e+','E+').replace('e-','E-').replace(/E([+-])(\d)$/,'E$10$2');}
 var s=parseFloat(v.toPrecision(10)).toString();
 return s;
}
function splitSections(code){
 var out=[],cur='',q=false;
 for(var i=0;i<code.length;i++){var ch=code[i];
  if(ch==='"')q=!q;
  if(ch==='\\'&&!q){cur+=ch+(code[i+1]||'');i++;continue;}
  if(ch===';'&&!q){out.push(cur);cur='';continue;}
  cur+=ch;}
 out.push(cur);return out;
}
function isDateCode(sec){
 var s=sec.replace(/"[^"]*"/g,'').replace(/\\./g,'').replace(/\[[^\]]*\]/g,function(m){return /^\[(h|m|s)+\]$/i.test(m)?'h':'';}).replace(/_./g,'').replace(/\*./g,'');
 return /[ymdhs]/i.test(s)&&!/^\s*General\s*$/i.test(s)&&!/E[+-]/i.test(s);
}
function serialToDate(v){
 var ms=Math.round(v*86400000);
 if(date1904)return new Date(Date.UTC(1904,0,1)+ms);
 if(v<60)return new Date(Date.UTC(1899,11,31)+ms);
 return new Date(Date.UTC(1899,11,30)+ms);
}
function fmtDate(v,sec){
 var d=serialToDate(v),Y=d.getUTCFullYear(),Mo=d.getUTCMonth(),Da=d.getUTCDate(),H=d.getUTCHours(),Mi=d.getUTCMinutes(),Se=d.getUTCSeconds(),Wd=d.getUTCDay();
 var ampm=/AM\/PM|A\/P/i.test(sec);
 var toks=[],re=/\[(h+|m+|s+)\]|"([^"]*)"|\\(.)|AM\/PM|A\/P|y{1,4}|m{1,5}|d{1,4}|h{1,2}|s{1,2}|\.0+|_.|\*.|\[[^\]]*\]|./gi,m;
 while((m=re.exec(sec)))toks.push(m[0]);
 var out='';
 for(var i=0;i<toks.length;i++){
  var t=toks[i],tl=t.toLowerCase();
  if(t[0]==='['&&/^\[(h+|m+|s+)\]$/i.test(t)){var u=tl[1];var tot=Math.floor(v*86400+0.5);out+=u==='h'?Math.floor(tot/3600):u==='m'?Math.floor(tot/60):tot;continue;}
  if(t[0]==='['){var cs=/^\[\$([^\]\-]*)/.exec(t);if(cs)out+=cs[1];continue;}
  if(t[0]==='"'){out+=t.slice(1,-1);continue;}
  if(t[0]==='\\'){out+=t[1];continue;}
  if(t[0]==='_'){out+=' ';continue;}
  if(t[0]==='*')continue;
  if(/^y+$/.test(tl)){out+=tl.length<=2?pad(Y%100,2):pad(Y,4);continue;}
  if(/^d+$/.test(tl)){out+=tl.length===1?Da:tl.length===2?pad(Da,2):tl.length===3?DAY[Wd].substr(0,3):DAY[Wd];continue;}
  if(/^h+$/.test(tl)){var hh=ampm?((H%12)||12):H;out+=tl.length===1?hh:pad(hh,2);continue;}
  if(/^s+$/.test(tl)){out+=tl.length===1?Se:pad(Se,2);continue;}
  if(/^m+$/.test(tl)){
   var isMin=false,j;
   for(j=i-1;j>=0;j--){var p=toks[j].toLowerCase();if(/^h+$/.test(p)||/^\[h+\]$/.test(p)){isMin=true;break;}if(/^[ymd]+$/.test(p))break;if(/^[a-z]/.test(p)&&!/^(am|a)\//.test(p))break;}
   if(!isMin)for(j=i+1;j<toks.length;j++){var q=toks[j].toLowerCase();if(/^s+$/.test(q)){isMin=true;break;}if(/^[ymdh]+$/.test(q))break;}
   if(isMin)out+=tl.length===1?Mi:pad(Mi,2);
   else out+=tl.length===1?(Mo+1):tl.length===2?pad(Mo+1,2):tl.length===3?MON[Mo].substr(0,3):tl.length===4?MON[Mo]:MON[Mo].substr(0,1);
   continue;}
  if(/^am\/pm$/i.test(t)){out+=H<12?'AM':'PM';continue;}
  if(/^a\/p$/i.test(t)){out+=H<12?'A':'P';continue;}
  if(/^\.0+$/.test(t)){out+='.'+pad(Math.floor((v*86400%1)*Math.pow(10,t.length-1)+1e-6),t.length-1);continue;}
  out+=t;
 }
 return out;
}
function groupInt(s){return s.replace(/\B(?=(\d{3})+(?!\d))/g,',');}
function fmtNumSec(v,sec,showSign){
 // sec: bitta bo'lim (raqam)
 var s=sec.replace(/\[(Red|Black|Blue|Green|Magenta|White|Yellow|Cyan|Color\s*\d+)\]/ig,'').replace(/\[[<>=][^\]]*\]/g,'');
 var pre='',suf='',body='',state=0,i,ch;
 var lit=function(){return '';};
 var toks=[];
 for(i=0;i<s.length;i++){
  ch=s[i];
  if(ch==='"'){var j=s.indexOf('"',i+1);if(j<0)j=s.length;toks.push({l:s.substring(i+1,j)});i=j;continue;}
  if(ch==='\\'){toks.push({l:s[i+1]||''});i++;continue;}
  if(ch==='_'){toks.push({l:' '});i++;continue;}
  if(ch==='*'){i++;continue;}
  if(ch==='['){var j2=s.indexOf(']',i);if(j2<0)j2=s.length;var inner=s.substring(i+1,j2);var m=/^\$([^\-\]]*)/.exec(inner);if(m)toks.push({l:m[1]});i=j2;continue;}
  toks.push({c:ch});
 }
 var pct=0,firstD=-1,lastD=-1;
 toks.forEach(function(t,k){if(t.c==='%')pct++;if(t.c&&/[#0?]/.test(t.c)){if(firstD<0)firstD=k;lastD=k;}});
 var val=Math.abs(v)*Math.pow(100,pct>0?1:0)*(pct>1?Math.pow(100,pct-1):1);
 if(pct===0)val=Math.abs(v);
 var sciIdx=-1;toks.forEach(function(t,k){if(t.c==='E'&&toks[k+1]&&(toks[k+1].c==='+'||toks[k+1].c==='-'))sciIdx=k;});
 var out='';
 if(firstD<0){ // raqam joylashtirgichi yo'q
  toks.forEach(function(t){out+=t.l!==undefined?t.l:(t.c==='%'?'%':t.c);});
  return (showSign&&v<0?'-':'')+out;
 }
 var intPart=[],decPart=[],seenDot=false,comma=false,trailCommas=0;
 for(i=firstD;i<=lastD;i++){
  var t=toks[i];
  if(t.l!==undefined)continue;
  if(t.c==='.'){seenDot=true;continue;}
  if(t.c===','){if(!seenDot){var nx=toks.slice(i+1,lastD+1).some(function(z){return z.c&&/[#0?]/.test(z.c);});if(nx)comma=true;else trailCommas++;}continue;}
  if(/[#0?]/.test(t.c)){(seenDot?decPart:intPart).push(t.c);}
 }
 // trailing commas after last placeholder
 for(i=lastD+1;i<toks.length&&toks[i].c===',';i++){trailCommas++;toks[i]={l:''};}
 val=val/Math.pow(1000,trailCommas);
 var body2;
 if(sciIdx>=0){
  var expDigits=0;for(i=sciIdx+2;i<toks.length;i++){if(toks[i].c==='0')expDigits++;else break;}
  var e=val===0?0:Math.floor(Math.log10(val));var mant=val/Math.pow(10,e);
  var ds=decPart.length;var ms=mant.toFixed(ds);if(parseFloat(ms)>=10){mant/=10;e++;ms=mant.toFixed(ds);}
  body2=ms+'E'+(e<0?'-':'+')+pad(Math.abs(e),expDigits);
  var res='';for(i=0;i<firstD;i++)res+=toks[i].l!==undefined?toks[i].l:toks[i].c;res+=body2;
  return (showSign&&v<0?'-':'')+res;
 }
 var dn=decPart.length,txt=val.toFixed(Math.min(dn,20));
 if(/e/i.test(txt))txt=val.toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:dn});
 var ip=txt.split('.')[0],dp=(txt.split('.')[1]||'');
 var minInt=intPart.filter(function(c){return c==='0';}).length;
 var qI=intPart.filter(function(c){return c==='?';}).length;
 if(ip==='0'&&minInt===0&&intPart.length>0)ip='';
 while(ip.length<minInt)ip='0'+ip;
 if(comma)ip=groupInt(ip);
 // o'nlik: ortiqcha '#' nollarni olib tashlaymiz, '?' bo'sh joy
 var dd='';
 for(i=0;i<dn;i++){var pc=decPart[i],dch=dp[i]||'0';
  if(pc==='0')dd+=dch;else{ // # yoki ?
   var rest=dp.substr(i);if(/^0*$/.test(rest)){if(pc==='?')dd+=' ';}else dd+=dch;}}
 body2=ip+(dn>0&&(dd.replace(/ /g,'').length>0||decPart.indexOf('0')>=0)?'.'+dd:(dn>0&&dd.length>0?'.'+dd:''));
 if(dn>0&&dd.trim()===''&&decPart.indexOf('0')<0)body2=ip;
 var res2='';
 for(i=0;i<firstD;i++)res2+=toks[i].l!==undefined?toks[i].l:(toks[i].c==='%'?'%':toks[i].c);
 res2+=body2;
 for(i=lastD+1;i<toks.length;i++)res2+=toks[i].l!==undefined?toks[i].l:(toks[i].c==='%'?'%':toks[i].c);
 return (showSign&&v<0?'-':'')+res2;
}
function formatValue(v,code){
 if(typeof v==='string')return v;
 if(typeof v==='boolean')return v?'TRUE':'FALSE';
 if(v&&v.err)return v.err;
 if(code===undefined||code==='General'||code==='')return genNum(v);
 var secs=splitSections(code),sec,showSign=true;
 if(secs.length===1)sec=secs[0];
 else if(v<0){sec=secs[1];showSign=false;}
 else if(v===0&&secs.length>=3)sec=secs[2];
 else sec=secs[0];
 if(secs.length>=2&&v<0&&secs[1]==='')sec=secs[0];
 if(/^\s*General\s*$/i.test(sec.replace(/\[[^\]]*\]/g,'')))return (v<0&&!showSign?genNum(Math.abs(v)):genNum(v));
 if(sec.replace(/\[[^\]]*\]/g,'').trim()==='@')return genNum(v);
 try{
  if(isDateCode(sec)){if(v<0)return '#######';return fmtDate(v,sec.replace(/\[(Red|Black|Blue|Green|Magenta|White|Yellow|Cyan)\]/ig,''));}
  return fmtNumSec(v,sec,showSign);
 }catch(e){return genNum(v);}
}
window.__x.fmt=formatValue;

// ------------------------------------------------------------ ish kitobi
var RELS={};
var shared=[];
var sheets=[];
var cur=0;
var sharedRich={};
function richOf(si){
 var rs=kids(si,'r');if(!rs.length)return null;
 var html='',xml='',ser=new XMLSerializer();
 rs.forEach(function(r){
  var rp=kid(r,'rPr'),css='';
  if(rp){
   var f=parseFont(rp);
   if(f.b)css+='font-weight:bold;';if(f.i)css+='font-style:italic;';
   var td=[];if(f.u)td.push('underline');if(f.s)td.push('line-through');if(td.length)css+='text-decoration:'+td.join(' ')+';';
   if(f.color)css+='color:'+f.color+';';if(f.sz)css+='font-size:'+f.sz+'pt;';if(f.name)css+="font-family:'"+f.name+"',Carlito,Calibri,sans-serif;";
   if(f.va==='superscript')css+='vertical-align:super;font-size:80%;';if(f.va==='subscript')css+='vertical-align:sub;font-size:80%;';
  }
  var t=kid(r,'t');html+='<span style="'+css+'">'+esc(t?t.textContent:'')+'</span>';
  xml+=ser.serializeToString(r).replace(/ xmlns="[^"]*"/g,'');
 });
 return {html:html,xml:xml};
}
function loadBook(){
 var wb=X(D.parts['xl/workbook.xml']),root=wb.documentElement;
 var pr=kid(root,'workbookPr');date1904=pr&&(pr.getAttribute('date1904')==='1'||pr.getAttribute('date1904')==='true');
 var rl=D.parts['xl/_rels/workbook.xml.rels'];
 if(rl)kids(X(rl).documentElement,'Relationship').forEach(function(r){RELS[r.getAttribute('Id')]=r.getAttribute('Target');});
 var ss=D.parts['xl/sharedStrings.xml'];
 if(ss)kids(X(ss).documentElement,'si').forEach(function(si){
  var t='';var rr=richOf(si);if(rr)sharedRich[shared.length]=rr;
  (function walk(e){for(var c=e.firstElementChild;c;c=c.nextElementSibling){if(c.localName==='t')t+=c.textContent;else if(c.localName==='r')walk(c);}})(si);
  shared.push(t);});
 kids(kid(root,'sheets'),'sheet').forEach(function(s){
  var rid=s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||s.getAttribute('r:id');
  var tg=RELS[rid]||'';var path=tg.charAt(0)==='/'?tg.substr(1):'xl/'+tg;
  sheets.push({name:s.getAttribute('name'),path:path,state:s.getAttribute('state')||'visible',loaded:false,cells:{},changed:false});
 });
 sheets=sheets.filter(function(s){return D.parts[s.path]!==undefined;});
 window.__wbDoc=wb;
}
function K(r,c){return r*20000+c;}
function loadSheet(sh){
 if(sh.loaded)return;sh.loaded=true;
 var d=X(D.parts[sh.path]);sh.doc=d;var ws=d.documentElement;
 sh.defRowPt=15;sh.defColW=null;sh.cols=[];sh.rowInfo={};sh.merges=[];sh.grid=true;sh.maxR=0;sh.maxC=0;
 var sfp=kid(ws,'sheetFormatPr');if(sfp){sh.defRowPt=parseFloat(at(sfp,'defaultRowHeight','15'));var dc=sfp.getAttribute('defaultColWidth');if(dc)sh.defColW=parseFloat(dc);else{var bw=sfp.getAttribute('baseColWidth');sh.defColW=null;}}
 var sv=kid(kid(ws,'sheetViews'),'sheetView');
 if(sv){sh.grid=!(sv.getAttribute('showGridLines')==='0'||sv.getAttribute('showGridLines')==='false');
  var pane=kid(sv,'pane');if(pane&&(pane.getAttribute('state')==='frozen'||pane.getAttribute('state')==='frozenSplit')){sh.freezeX=parseInt(pane.getAttribute('xSplit')||'0',10);sh.freezeY=parseInt(pane.getAttribute('ySplit')||'0',10);}}
 kids(kid(ws,'cols'),'col').forEach(function(c){
  var mn=parseInt(c.getAttribute('min'),10),mx=parseInt(c.getAttribute('max'),10),w=parseFloat(at(c,'width','0')),hid=c.getAttribute('hidden')==='1'||c.getAttribute('hidden')==='true';
  for(var i=mn;i<=Math.min(mx,mn+400);i++)sh.cols[i]={w:w,hidden:hid,s:c.getAttribute('style')};
 });
 var sd=kid(ws,'sheetData'),rowN=0;
 kids(sd,'row').forEach(function(re){
  var r=parseInt(re.getAttribute('r')||(rowN+1),10);rowN=r;
  var ri={ht:re.getAttribute('ht')?parseFloat(re.getAttribute('ht')):null,hidden:re.getAttribute('hidden')==='1'||re.getAttribute('hidden')==='true',s:re.getAttribute('customFormat')==='1'?parseInt(re.getAttribute('s')||'0',10):null};
  ri.at={};for(var ai=0;ai<re.attributes.length;ai++){var an=re.attributes[ai].name;if(an!=='r'&&an!=='spans'&&an!=='ht'&&an!=='hidden'&&an!=='customHeight'&&an!=='s'&&an!=='customFormat')ri.at[an]=re.attributes[ai].value;}
  sh.rowInfo[r]=ri;var cn=0;
  kids(re,'c').forEach(function(ce){
   var ref=ce.getAttribute('r'),rc=ref?pref(ref):null,c;
   if(rc){c=rc.c;}else{c=cn+1;}
   cn=c;
   var t=ce.getAttribute('t'),s=parseInt(ce.getAttribute('s')||'0',10),ve=kid(ce,'v'),fe=kid(ce,'f'),cell={s:s,f:null};
   if(fe){var ft=fe.getAttribute('t');if(ft==='shared'){cell.si=fe.getAttribute('si');if(fe.textContent){cell.f=fe.textContent;cell.master=true;}else cell.shf=true;}else cell.f=fe.textContent;if(ft==='array')cell.arr=true;}
   if(t==='s'){var sidx=parseInt(ve?ve.textContent:'0',10);cell.k='s';cell.v=shared[sidx]||'';if(sharedRich[sidx]&&!cell.f)cell.rich=sharedRich[sidx];}
   else if(t==='str'){cell.k='s';cell.v=ve?ve.textContent:'';}
   else if(t==='inlineStr'){var is=kid(ce,'is'),tx='';if(is)(function w(e){for(var x=e.firstElementChild;x;x=x.nextElementSibling){if(x.localName==='t')tx+=x.textContent;else if(x.localName==='r')w(x);}})(is);cell.k='s';cell.v=tx;if(is){var rr2=richOf(is);if(rr2&&!cell.f)cell.rich=rr2;}}
   else if(t==='b'){cell.k='b';cell.v=ve&&ve.textContent==='1';}
   else if(t==='e'){cell.k='e';cell.v=ve?ve.textContent:'#N/A';}
   else{if(ve&&ve.textContent!==''){cell.k='n';cell.v=parseFloat(ve.textContent);}else{cell.k=null;cell.v=null;}}
   cell.pos=[r,c];sh.cells[K(r,c)]=cell;
   if(cell.k!==null||cell.f||s){if(r>sh.maxR)sh.maxR=r;if(c>sh.maxC)sh.maxC=c;}
  });
 });
 kids(kid(ws,'mergeCells'),'mergeCell').forEach(function(m){
  var p=(m.getAttribute('ref')||'').split(':');if(p.length!==2)return;var a=pref(p[0]),b=pref(p[1]);if(!a||!b)return;
  sh.merges.push({r1:a.r,c1:a.c,r2:b.r,c2:b.c});
  if(b.r>sh.maxR&&b.r<2000)sh.maxR=Math.max(sh.maxR,b.r);if(b.c>sh.maxC&&b.c<200)sh.maxC=Math.max(sh.maxC,b.c);
 });
 var dim=kid(ws,'dimension');
 if(dim){var dp=(dim.getAttribute('ref')||'').split(':'),de=pref(dp[dp.length-1]);if(de){if(de.r>sh.maxR&&de.r<=5000)sh.maxR=de.r;if(de.c>sh.maxC&&de.c<=200)sh.maxC=de.c;}}
 parseCF(sh,ws);
 parseDrawings(sh,ws);
 // umumiy (shared) formulalarni har bir katak uchun ochamiz
 shareExpand(sh);
 // birlashgan kataklar xaritasi
 sh.mergeAt={};sh.covered={};
 sh.merges.forEach(function(m){sh.mergeAt[K(m.r1,m.c1)]=m;for(var r=m.r1;r<=m.r2;r++)for(var c=m.c1;c<=m.c2;c++)if(r!==m.r1||c!==m.c1)sh.covered[K(r,c)]=1;});
}
function shiftF(f,dr,dc){
 if(!dr&&!dc)return f;
 var out='',i=0;
 // qator literallarini saqlab, havolalarni siljitamiz
 var re=/"(?:[^"]|"")*"|((?:'(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g;
 return f.replace(re,function(m,sh,dc1,col,dr1,row){
  if(m[0]==='"')return m;
  var c=c2n(col.toUpperCase()),r=parseInt(row,10);
  if(!dc1)c+=dc;if(!dr1)r+=dr;
  if(c<1||r<1)return '#REF!';
  return (sh||'')+dc1+n2c(c)+dr1+r;});
}
function shareExpand(sh){
 var masters={};
 Object.keys(sh.cells).forEach(function(k){var c=sh.cells[k];if(c.master)masters[c.si]={f:c.f,r:Math.floor(k/20000),c:k%20000};});
 Object.keys(sh.cells).forEach(function(k){var c=sh.cells[k];if(c.shf){var m=masters[c.si];if(m){c.f=shiftF(m.f,Math.floor(k/20000)-m.r,(k%20000)-m.c);}}});
}
function cellText(sh,cell){
 if(!cell||cell.k===null||cell.k===undefined)return '';
 var xf=S.xfs[cell.s]||S.xfs[0];
 if(cell.k==='s')return cell.v;
 if(cell.k==='b')return cell.v?'TRUE':'FALSE';
 if(cell.k==='e')return cell.v;
 return formatValue(cell.v,fmtCode(xf));
}

// ------------------------------------------------------------ shartli formatlash
function parseRanges(sq){
 return (sq||'').split(/\s+/).filter(Boolean).map(function(p){var q=p.split(':'),a=pref(q[0]),b=pref(q[q.length-1]);if(!a||!b)return null;return {r1:Math.min(a.r,b.r),c1:Math.min(a.c,b.c),r2:Math.max(a.r,b.r),c2:Math.max(a.c,b.c)};}).filter(Boolean);
}
function parseCF(sh,ws){
 sh.cf=[];
 kids(ws,'conditionalFormatting').forEach(function(g){
  var rngs=parseRanges(g.getAttribute('sqref'));if(!rngs.length)return;
  kids(g,'cfRule').forEach(function(r){
   var o={type:r.getAttribute('type'),op:r.getAttribute('operator'),pri:parseInt(r.getAttribute('priority')||'9999',10),dxf:r.getAttribute('dxfId')!==null?parseInt(r.getAttribute('dxfId'),10):null,
    text:r.getAttribute('text'),stop:r.getAttribute('stopIfTrue')==='1',rank:parseInt(r.getAttribute('rank')||'10',10),bottom:r.getAttribute('bottom')==='1',percent:r.getAttribute('percent')==='1',
    above:r.getAttribute('aboveAverage')!=='0',eqAvg:r.getAttribute('equalAverage')==='1',ranges:rngs,formulas:kids(r,'formula').map(function(f){return f.textContent;})};
   var cs=kid(r,'colorScale');
   if(cs){o.cfvo=kids(cs,'cfvo').map(function(v){return {t:v.getAttribute('type'),v:v.getAttribute('val')};});o.colors=kids(cs,'color').map(colorOf);}
   var db=kid(r,'dataBar');
   if(db){o.cfvo=kids(db,'cfvo').map(function(v){return {t:v.getAttribute('type'),v:v.getAttribute('val')};});o.barColor=colorOf(kid(db,'color'))||'#638EC6';}
   var is=kid(r,'iconSet');
   if(is){o.icons=is.getAttribute('iconSet')||'3TrafficLights1';o.cfvo=kids(is,'cfvo').map(function(v){return {t:v.getAttribute('type'),v:v.getAttribute('val')};});o.rev=is.getAttribute('reverse')==='1';o.showVal=is.getAttribute('showValue')!=='0';}
   sh.cf.push(o);
  });
 });
 sh.cf.sort(function(a,b){return a.pri-b.pri;});
}
function inRanges(rngs,r,c){for(var i=0;i<rngs.length;i++){var g=rngs[i];if(r>=g.r1&&r<=g.r2&&c>=g.c1&&c<=g.c2)return true;}return false;}
function cfNums(sh,rule){
 if(rule.cache&&rule.cache.nums)return rule.cache.nums;
 var out=[],cnt={};
 rule.ranges.forEach(function(g){for(var r=g.r1;r<=Math.min(g.r2,sh.maxR);r++)for(var c=g.c1;c<=Math.min(g.c2,sh.maxC);c++){var cl=sh.cells[K(r,c)];if(cl&&cl.k==='n')out.push(cl.v);if(cl&&cl.k!==null&&cl.k!==undefined){var kk=String(cl.v).toLowerCase();cnt[kk]=(cnt[kk]||0)+1;}}});
 out.sort(function(a,b){return a-b;});
 rule.cache={nums:out,cnt:cnt,min:out[0],max:out[out.length-1],avg:out.length?out.reduce(function(a,b){return a+b;},0)/out.length:0};
 return out;
}
function cfvoVal(v,nums,rule,si){
 var t=v.t,x=v.v!==null?parseFloat(v.v):0;
 if(t==='min')return nums[0];if(t==='max')return nums[nums.length-1];
 if(t==='num')return x;
 if(t==='percent')return nums[0]+(nums[nums.length-1]-nums[0])*x/100;
 if(t==='percentile'){var i=(nums.length-1)*x/100,lo=Math.floor(i),hi=Math.ceil(i);return nums[lo]+(nums[hi]-nums[lo])*(i-lo);}
 if(t==='formula'){try{return toNum(one(window.__x.evalStr(v.v,si)));}catch(e){return 0;}}
 return x;
}
function hex2rgb(h){return [parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16)];}
function lerpColor(a,b,t){var x=hex2rgb(a),y=hex2rgb(b);return 'rgb('+[0,1,2].map(function(i){return Math.round(x[i]+(y[i]-x[i])*t);}).join(',')+')';}
var ICONS={arrows:['⬇','➡','⬆'],arrows5:['⬇','↘','➡','↗','⬆'],lights:['●','●','●'],symbols:['✖','!','✔'],flags:['⚑','⚑','⚑'],stars:['☆','◐','★'],quarters:['○','◔','◑','◕','●'],boxes:['□','▫','▪','■','■']};
var ICOLS3=['#e0412e','#f2b01e','#3aa655'];
function iconFor(rule,idx,n){
 var nm=rule.icons||'',set;
 if(/Arrows/.test(nm))set=n===5?ICONS.arrows5:(n===4?['⬇','↘','↗','⬆']:ICONS.arrows);
 else if(/Symbols/.test(nm))set=ICONS.symbols;else if(/Flags/.test(nm))set=ICONS.flags;else if(/Stars/.test(nm))set=ICONS.stars;
 else if(/Quarters/.test(nm))set=ICONS.quarters;else if(/Boxes/.test(nm))set=ICONS.boxes;else set=n===5?['●','●','●','●','●']:(n===4?['●','●','●','●']:ICONS.lights);
 var cols=n===3?ICOLS3:(n===4?['#e0412e','#f2b01e','#9bc53d','#3aa655']:['#e0412e','#f08a2e','#f2b01e','#9bc53d','#3aa655']);
 if(/Gray/.test(nm))cols=cols.map(function(){return '#777';});
 var i=rule.rev?n-1-idx:idx;
 return {g:set[Math.min(i,set.length-1)],c:cols[Math.min(i,cols.length-1)]};
}
function cfStyle(sh,si,r,c,cell){
 var out={css:'',bar:null,icon:null},set={};
 for(var i=0;i<sh.cf.length;i++){
  var rule=sh.cf[i];if(!inRanges(rule.ranges,r,c))continue;
  var hit=false,t=rule.type,v=cell&&cell.k!==null&&cell.k!==undefined?cell.v:null,isNum=cell&&cell.k==='n';
  try{
   if(t==='cellIs'){
    if(v===null)hit=false;
    else{var f1=rule.formulas[0]?window.__x.evalStr(rule.formulas[0],si):null,f2=rule.formulas[1]?window.__x.evalStr(rule.formulas[1],si):null,op=rule.op;
     var cp=function(a,b,o){return compare(a,b,o);};
     if(op==='equal')hit=cp(v,f1,'=');else if(op==='notEqual')hit=cp(v,f1,'<>');else if(op==='greaterThan')hit=cp(v,f1,'>');else if(op==='lessThan')hit=cp(v,f1,'<');
     else if(op==='greaterThanOrEqual')hit=cp(v,f1,'>=');else if(op==='lessThanOrEqual')hit=cp(v,f1,'<=');
     else if(op==='between')hit=cp(v,f1,'>=')&&cp(v,f2,'<=');else if(op==='notBetween')hit=!(cp(v,f1,'>=')&&cp(v,f2,'<='));}
   }else if(t==='expression'){
    var tr=rule.ranges[0].r1,tc=rule.ranges[0].c1,fx=shiftF(rule.formulas[0]||'FALSE',r-tr,c-tc);
    hit=!!toBool(one(window.__x.evalStr(fx,si,r,c)));
   }else if(t==='containsText'||t==='notContainsText'||t==='beginsWith'||t==='endsWith'){
    var tx=cellText(sh,cell).toLowerCase(),q=(rule.text||'').toLowerCase();
    hit=t==='containsText'?tx.indexOf(q)>=0:t==='notContainsText'?tx.indexOf(q)<0:t==='beginsWith'?tx.indexOf(q)===0:(tx.length>=q.length&&tx.lastIndexOf(q)===tx.length-q.length);
   }else if(t==='containsBlanks')hit=v===null||v==='';
   else if(t==='notContainsBlanks')hit=!(v===null||v==='');
   else if(t==='containsErrors')hit=!!(cell&&cell.k==='e');
   else if(t==='notContainsErrors')hit=!(cell&&cell.k==='e');
   else if(t==='duplicateValues'||t==='uniqueValues'){cfNums(sh,rule);if(v!==null){var n=rule.cache.cnt[String(v).toLowerCase()]||0;hit=t==='duplicateValues'?n>1:n===1;}}
   else if(t==='top10'){var nums=cfNums(sh,rule);if(isNum){var k=rule.percent?Math.max(1,Math.floor(nums.length*rule.rank/100)):rule.rank;
     if(rule.bottom)hit=v<=nums[Math.min(k,nums.length)-1];else hit=v>=nums[Math.max(0,nums.length-k)];}}
   else if(t==='aboveAverage'){cfNums(sh,rule);if(isNum){var a=rule.cache.avg;hit=rule.above?(rule.eqAvg?v>=a:v>a):(rule.eqAvg?v<=a:v<a);}}
   else if(t==='colorScale'){
    var nums2=cfNums(sh,rule);
    if(isNum&&nums2.length&&rule.colors&&rule.colors.length>=2){
     var vals=rule.cfvo.map(function(x){return cfvoVal(x,nums2,rule,si);}),cols=rule.colors,col=null;
     if(vals.length===2){var tt=vals[1]===vals[0]?0:Math.max(0,Math.min(1,(v-vals[0])/(vals[1]-vals[0])));col=lerpColor(cols[0],cols[1],tt);}
     else{if(v<=vals[1]){var t1=vals[1]===vals[0]?0:Math.max(0,(v-vals[0])/(vals[1]-vals[0]));col=lerpColor(cols[0],cols[1],t1);}
      else{var t2=vals[2]===vals[1]?1:Math.min(1,(v-vals[1])/(vals[2]-vals[1]));col=lerpColor(cols[1],cols[2],t2);}}
     if(!set.bg){out.css+='background-color:'+col+';';set.bg=1;}
    }
    continue;
   }else if(t==='dataBar'){
    var nums3=cfNums(sh,rule);
    if(isNum&&nums3.length){var mn=cfvoVal(rule.cfvo[0],nums3,rule,si),mx=cfvoVal(rule.cfvo[1]||{t:'max'},nums3,rule,si),p=mx===mn?1:Math.max(0,Math.min(1,(v-mn)/(mx-mn)));
     out.bar={p:p,color:rule.barColor};}
    continue;
   }else if(t==='iconSet'){
    var nums4=cfNums(sh,rule);
    if(isNum&&nums4.length){var n2=rule.cfvo.length,idx=0;
     for(var q2=1;q2<n2;q2++){var th=cfvoVal(rule.cfvo[q2],nums4,rule,si);if(v>=th)idx=q2;}
     out.icon=iconFor(rule,idx,n2);out.showVal=rule.showVal;}
    continue;
   }
  }catch(e){hit=false;}
  if(hit&&rule.dxf!==null&&S.dxfs&&S.dxfs[rule.dxf]){
   var d=S.dxfs[rule.dxf];
   if(d.color&&!set.color){out.css+='color:'+d.color+';';set.color=1;}
   if(d.bg&&!set.bg){out.css+='background-color:'+d.bg+';';set.bg=1;}
   if(d.b&&!set.b){out.css+='font-weight:bold;';set.b=1;}
   if(d.i&&!set.i){out.css+='font-style:italic;';set.i=1;}
   if((d.u||d.s)&&!set.td){out.css+='text-decoration:'+[d.u?'underline':'',d.s?'line-through':''].join(' ')+';';set.td=1;}
   if(d.bd&&!set.bd){['left','right','top','bottom'].forEach(function(k){if(d.bd[k])out.css+='border-'+k+':'+bcss(d.bd[k])+';';});set.bd=1;}
  }
  if(hit&&rule.stop)break;
 }
 return out;
}
function cfDecor(sh,si,r,c,cell,txtHtml){
 // returns {style, html}
 if(!sh.cf||!sh.cf.length)return null;
 var o=cfStyle(sh,si,r,c,cell);
 if(!o.css&&!o.bar&&!o.icon)return null;
 var css=o.css,html=txtHtml;
 if(o.bar)css+='background-image:linear-gradient(to right,'+o.bar.color+' '+Math.round(o.bar.p*100)+'%,transparent '+Math.round(o.bar.p*100)+'%);background-size:100% 70%;background-repeat:no-repeat;background-position:center;';
 if(o.icon)html='<span style="color:'+o.icon.c+';margin-right:3px">'+o.icon.g+'</span>'+(o.showVal===false?'':txtHtml);
 return {style:css,html:html};
}

// ------------------------------------------------------------ rasm va diagrammalar
var NS_R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function relsOf(path){
 var dir=path.substring(0,path.lastIndexOf('/')),file=path.substring(path.lastIndexOf('/')+1),rp=dir+'/_rels/'+file+'.rels',t=D.parts[rp];
 var out={};if(!t)return out;
 kids(X(t).documentElement,'Relationship').forEach(function(r){out[r.getAttribute('Id')]=normPath(dir,r.getAttribute('Target'));});
 return out;
}
function normPath(dir,t){
 if(t.charAt(0)==='/')return t.substr(1);
 var parts=dir.split('/').filter(Boolean);
 t.split('/').forEach(function(sg){if(sg==='..')parts.pop();else if(sg!=='.'&&sg!=='')parts.push(sg);});
 return parts.join('/');
}
function descs(el,name,out){out=out||[];if(!el)return out;for(var c=el.firstElementChild;c;c=c.nextElementSibling){if(c.localName===name)out.push(c);descs(c,name,out);}return out;}
function parseDrawings(sh,ws){
 sh.drawings=[];
 var de=kid(ws,'drawing');if(!de)return;
 var rid=de.getAttributeNS(NS_R,'id')||de.getAttribute('r:id');
 var rels=relsOf(sh.path),dpath=rels[rid];if(!dpath||!D.parts[dpath])return;sh.drPath=dpath;
 var drels=relsOf(dpath),dd=X(D.parts[dpath]).documentElement;
 function pt(e){return e?{col:parseInt((kid(e,'col')||{}).textContent||'0',10),colOff:parseInt((kid(e,'colOff')||{}).textContent||'0',10),row:parseInt((kid(e,'row')||{}).textContent||'0',10),rowOff:parseInt((kid(e,'rowOff')||{}).textContent||'0',10)}:null;}
 for(var a=dd.firstElementChild;a;a=a.nextElementSibling){
  var ln=a.localName;if(ln!=='twoCellAnchor'&&ln!=='oneCellAnchor'&&ln!=='absoluteAnchor')continue;
  var o={from:pt(kid(a,'from')),to:pt(kid(a,'to')),pos:null,ext:null};
  var ex=kid(a,'ext');if(ex)o.ext={cx:parseInt(ex.getAttribute('cx')||'0',10),cy:parseInt(ex.getAttribute('cy')||'0',10)};
  var ps=kid(a,'pos');if(ps)o.pos={x:parseInt(ps.getAttribute('x')||'0',10),y:parseInt(ps.getAttribute('y')||'0',10)};
  var pic=kid(a,'pic'),gf=kid(a,'graphicFrame'),sp=kid(a,'sp');
  if(pic){var bl=descs(pic,'blip')[0];if(bl){var er=bl.getAttributeNS(NS_R,'embed')||bl.getAttribute('r:embed');var mp=drels[er];if(mp&&D.media&&D.media[mp]){o.kind='img';o.src=D.media[mp];sh.drawings.push(o);}}}
  else if(gf){var ch=descs(gf,'chart')[0];if(ch){var cr=ch.getAttributeNS(NS_R,'id')||ch.getAttribute('r:id');var cp=drels[cr];if(cp&&D.parts[cp]){o.kind='chart';o.path=cp;sh.drawings.push(o);}}}
  else if(sp){var tx=descs(sp,'p').map(function(p){return descs(p,'t').map(function(t){return t.textContent;}).join('');}).join('\n');if(tx.trim()){o.kind='text';o.text=tx;sh.drawings.push(o);}}
 }
 sh.drawings.forEach(function(d){
  var ec=d.to?d.to.col+1:(d.from?d.from.col+Math.ceil((d.ext?d.ext.cx/9525:0)/64)+1:0),er=d.to?d.to.row+1:(d.from?d.from.row+Math.ceil((d.ext?d.ext.cy/9525:0)/20)+1:0);
  if(ec>sh.maxC&&ec<=100)sh.maxC=ec;if(er>sh.maxR&&er<=3000)sh.maxR=er;
 });
}
function colLeft(sh,c0){var x=42;for(var c=1;c<=c0;c++)x+=colPx(sh,c);return x;}
function cellEdge(sh,col,colOff,row,rowOff){
 // col,row: 0-asosli
 var r=row+1,c=col+1;
 if(r>sh.vR||c>sh.vC){return null;}
 ensureRows(r);
 var td=tdAt(r,c),wr=document.getElementById('wrap').getBoundingClientRect();
 if(!td){return null;}
 var rc=td.getBoundingClientRect();
 return {x:rc.left-wr.left+colOff/9525,y:rc.top-wr.top+rowOff/9525};
}
function placeDrawings(){
 var old=document.getElementById('ov');if(old)old.parentNode.removeChild(old);
 var sh=sheets[cur];if(!sh||!sh.drawings||!sh.drawings.length)return;
 var ov=document.createElement('div');ov.id='ov';document.getElementById('wrap').appendChild(ov);
 sh.drawings.forEach(function(d){
  var x,y,w,h;
  if(d.from){
   if(d.from.row>3000)return;
   var p1=cellEdge(sh,d.from.col,d.from.colOff,d.from.row,d.from.rowOff);if(!p1)return;
   x=p1.x;y=p1.y;
   if(d.to){if(d.to.row>3000)return;var p2=cellEdge(sh,d.to.col,d.to.colOff,d.to.row,d.to.rowOff);if(!p2)return;w=p2.x-x;h=p2.y-y;}
   else if(d.ext){w=d.ext.cx/9525;h=d.ext.cy/9525;}
  }else if(d.pos&&d.ext){x=42+d.pos.x/9525;y=20+d.pos.y/9525;w=d.ext.cx/9525;h=d.ext.cy/9525;}
  if(!(w>2&&h>2))return;
  var el=document.createElement('div');el.className='dr';el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;';
  if(d.kind==='img'){var im=document.createElement('img');im.src=d.src;im.style.cssText='width:100%;height:100%;object-fit:fill;';el.appendChild(im);}
  else if(d.kind==='chart'){try{el.innerHTML=renderChart(d.path,w,h);}catch(e){el.textContent='[diagramma]';}}
  else if(d.kind==='text'){el.className='dr tx';el.textContent=d.text;}
  ov.appendChild(el);
 });
}
// --- diagramma
var CPAL=['#4472C4','#ED7D31','#A5A5A5','#FFC000','#5B9BD5','#70AD47','#264478','#9E480E','#636363','#997300'];
var SCHEME={accent1:4,accent2:5,accent3:6,accent4:7,accent5:8,accent6:9,tx1:1,bg1:0,tx2:3,bg2:2,dk1:1,lt1:0,dk2:3,lt2:2};
function fillOf(sp){
 if(!sp)return null;var sf=kid(sp,'solidFill');if(!sf)return null;var c=sf.firstElementChild;if(!c)return null;
 var base=null;
 if(c.localName==='srgbClr')base=c.getAttribute('val');
 else if(c.localName==='schemeClr'){var i=SCHEME[c.getAttribute('val')];base=i!==undefined?themeCols[i]:null;}
 if(!base)return null;
 var lm=kid(c,'lumMod'),lo=kid(c,'lumOff');
 if(lm||lo){var m=lm?parseInt(lm.getAttribute('val'),10)/100000:1,o=lo?parseInt(lo.getAttribute('val'),10)/100000:0;
  var t=o>0?o:(m<1?-(1-m):0);if(t)base=tint(base,t);}
 return '#'+base;
}
function refCells(f){
 // 'Sheet 1'!$A$1:$A$5  -> {sh,vals}
 if(!f)return null;
 var m=/^(?:'((?:[^']|'')+)'|([^!]+))!\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(f.replace(/^\(|\)$/g,''));
 if(!m)return null;
 var nm=(m[1]||m[2]).replace(/''/g,"'"),idx=-1;
 for(var i=0;i<sheets.length;i++)if(sheets[i].name===nm){idx=i;break;}
 if(idx<0)return null;
 var sh=sheets[idx];loadSheet(sh);
 var c1=c2n(m[3]),r1=parseInt(m[4],10),c2=m[5]?c2n(m[5]):c1,r2=m[6]?parseInt(m[6],10):r1,out=[];
 for(var r=r1;r<=r2;r++)for(var c=c1;c<=c2;c++){var cl=sh.cells[K(r,c)];if(cl&&cl.f&&cl.ev!==pass){try{evalCell(idx,cl);}catch(e){}}out.push(cl&&cl.k!==null&&cl.k!==undefined?{v:cl.v,k:cl.k,t:cellText(sh,cl)}:null);}
 return out;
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
var CHUNK=250;
function colPx(sh,c){var ci=sh.cols[c];if(ci){if(ci.hidden)return 0;if(ci.w>0)return Math.round(ci.w*7);}return sh.defColW?Math.round(sh.defColW*7):64;}
function rowHtml(sh,r,h){
 var maxC=sh.vC,ri=sh.rowInfo[r]||{},hpx=Math.round((ri.ht!==null&&ri.ht!==undefined?ri.ht:sh.defRowPt)*4/3);
 if(ri.hidden){h.push('<tr data-r="'+r+'" style="display:none"></tr>');return;}
 h.push('<tr data-r="'+r+'" style="height:'+hpx+'px"><th class="rh" data-rh="'+r+'">'+r+'</th>');
 for(var c=1;c<=maxC;c++){
  var key=K(r,c);
  if(sh.covered[key])continue;
  var cell=sh.cells[key],m=sh.mergeAt[key],s=cell?cell.s:(ri.s!==null&&ri.s!==undefined?ri.s:(sh.cols[c]&&sh.cols[c].s?parseInt(sh.cols[c].s,10):0));
  var cls=xfClass(s),txt=cellText(sh,cell),xf=S.xfs[s]||S.xfs[0];
  if(cell){if(cell.k==='n')cls+=' n';else if(cell.k==='b'||cell.k==='e')cls+=' b';}
  if(cell&&cell.k==='s'&&!xf.wrap&&(!xf.h||xf.h==='general'||xf.h==='left')){var nx=sh.cells[K(r,c+1)];if(!nx||(nx.k===null&&!nx.f))cls+=' sp';}
  var hid=colPx(sh,c)===0;
  var inner=(cell&&cell.rich&&!cell.f?cell.rich.html:esc(txt)),dec=cfDecor(sh,cur,r,c,cell,inner),stl=hid?'display:none;':'';
  if(dec){stl+=dec.style;inner=dec.html;}
  h.push('<td data-c="'+c+'" class="'+cls+'"'+(m?' colspan="'+(m.c2-m.c1+1)+'" rowspan="'+(m.r2-m.r1+1)+'"':'')+(stl?' style="'+stl+'"':'')+'>'+inner+'</td>');
 }
 h.push('</tr>');
}
function appendRows(upTo){
 var sh=sheets[cur];if(!sh||sh.nextRow>sh.vR)return;
 var end=Math.min(sh.vR,Math.max(upTo||0,sh.nextRow+CHUNK-1)),h=[];
 for(var r=sh.nextRow;r<=end;r++)rowHtml(sh,r,h);
 sh.nextRow=end+1;
 var tb=document.querySelector('#g tbody');if(tb)tb.insertAdjacentHTML('beforeend',h.join(''));
 document.getElementById('xs').textContent=cssRules.join('\n');
 if(sel)paintSel();
}
function ensureRows(r){var sh=sheets[cur];if(sh&&r>=sh.nextRow&&r<=sh.vR)appendRows(r);}
function render(){
 var sh=sheets[cur];loadSheet(sh);recalcAll(true);
 var maxR=Math.min(Math.max(sh.maxR+15,40),20000),maxC=Math.min(Math.max(sh.maxC+4,12),200);
 if(sh.maxR>maxR){maxR=sh.maxR;}
 sh.vR=maxR;sh.vC=maxC;sh.nextRow=1;
 var h=[];
 var totW=42;for(var c0=1;c0<=maxC;c0++)totW+=colPx(sh,c0);
 h.push('<table id="g"'+(sh.grid?'':' class="ng"')+' style="width:'+totW+'px"><colgroup><col style="width:42px">');
 for(var c=1;c<=maxC;c++){var w=colPx(sh,c);h.push('<col style="width:'+w+'px'+(w===0?';display:none':'')+'">');}
 h.push('</colgroup><tbody><tr class="hr"><th class="cn"></th>');
 for(c=1;c<=maxC;c++)h.push('<th data-h="'+c+'"'+(colPx(sh,c)===0?' style="display:none"':'')+'>'+n2c(c)+'</th>');
 h.push('</tr></tbody></table>');
 document.getElementById('wrap').innerHTML=h.join('');
 sel=null;
 appendRows(CHUNK);
 placeDrawings();paintFilter();
}
window.addEventListener('scroll',function(){
 var sh=sheets[cur];if(!sh||sh.nextRow>sh.vR)return;
 if(document.documentElement.scrollHeight-(window.scrollY+window.innerHeight)<2500)appendRows(0);
},{passive:true});
var sel=null; // {r1,c1,r2,c2,ar,ac}
window.__x.render=render;


// ------------------------------------------------------------ formula hisoblagich
function XErr(e){this.err=e;}
function Unsup(n){this.unsup=n;}
function tokenize(s){
 var out=[],i=0,m;
 var reNum=/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/,reStr=/^"(?:[^"]|"")*"/,reRef=/^(?:(?:'(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Za-z]{1,3}\$?\d+(?![A-Za-z0-9_(])/,
  reCol=/^(?:(?:'(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}(?![A-Za-z0-9_(])/,
  reId=/^[A-Za-z_][A-Za-z0-9_.]*/,reOp=/^(<>|<=|>=|[-+*\/^&=<>%(),:;])/,reErr=/^#(?:DIV\/0!|N\/A|NAME\?|NULL!|NUM!|REF!|VALUE!)/;
 while(i<s.length){
  var ch=s[i];
  if(ch===' '||ch==='\t'||ch==='\n'||ch==='\r'){i++;continue;}
  var rest=s.substr(i);
  if((m=reStr.exec(rest))){out.push({t:'str',v:m[0].slice(1,-1).replace(/""/g,'"')});i+=m[0].length;continue;}
  if((m=reErr.exec(rest))){out.push({t:'err',v:m[0]});i+=m[0].length;continue;}
  if((m=reRef.exec(rest))){out.push({t:'ref',v:m[0]});i+=m[0].length;continue;}
  if((m=reCol.exec(rest))){out.push({t:'colr',v:m[0]});i+=m[0].length;continue;}
  if((m=reNum.exec(rest))){out.push({t:'num',v:parseFloat(m[0])});i+=m[0].length;continue;}
  if(ch==="'"){var j=s.indexOf("!",i);if(j>0){var mm=/^'(?:[^']|'')+'![\$A-Za-z0-9:]+/.exec(rest);if(mm){out.push({t:'ref',v:mm[0]});i+=mm[0].length;continue;}}}
  if((m=reId.exec(rest))){var nx=s[i+m[0].length];out.push({t:(nx==='('?'fn':'id'),v:m[0]});i+=m[0].length;continue;}
  if((m=reOp.exec(rest))){out.push({t:'op',v:m[0]});i+=m[0].length;continue;}
  if(ch==='{'||ch==='}'){throw new Unsup('array');}
  throw new Unsup('tok');
 }
 return out;
}
function splitSheetRef(v,cur){
 var sh=cur,a=v,k=v.lastIndexOf('!');
 if(k>=0){var nm=v.substr(0,k);a=v.substr(k+1);if(nm[0]==="'")nm=nm.slice(1,-1).replace(/''/g,"'");
  var found=null;for(var i=0;i<sheets.length;i++)if(sheets[i].name.toLowerCase()===nm.toLowerCase()){found=i;break;}
  if(found===null)throw new XErr('#REF!');sh=found;}
 return {sh:sh,a:a};
}
function parseF(src,curSheet){
 var toks=tokenize(src),p=0;
 function peek(){return toks[p];}
 function isOp(v){return toks[p]&&toks[p].t==='op'&&toks[p].v===v;}
 function cmp(){
  var a=cat();
  while(toks[p]&&toks[p].t==='op'&&/^(=|<>|<=|>=|<|>)$/.test(toks[p].v)){var o=toks[p++].v;a={t:'bin',op:o,a:a,b:cat()};}
  return a;
 }
 function cat(){var a=add();while(isOp('&')){p++;a={t:'bin',op:'&',a:a,b:add()};}return a;}
 function add(){var a=mul();while(toks[p]&&toks[p].t==='op'&&(toks[p].v==='+'||toks[p].v==='-')){var o=toks[p++].v;a={t:'bin',op:o,a:a,b:mul()};}return a;}
 function mul(){var a=pow();while(toks[p]&&toks[p].t==='op'&&(toks[p].v==='*'||toks[p].v==='/')){var o=toks[p++].v;a={t:'bin',op:o,a:a,b:pow()};}return a;}
 function pow(){var a=unary();while(isOp('^')){p++;a={t:'bin',op:'^',a:a,b:unary()};}return a;}
 function unary(){
  if(isOp('-')){p++;return {t:'un',op:'-',a:unary()};}
  if(isOp('+')){p++;return unary();}
  var a=prim();
  while(isOp('%')){p++;a={t:'pct',a:a};}
  return a;
 }
 function refNode(v){
  var sr=splitSheetRef(v,curSheet),a=sr.a;
  if(a.indexOf(':')>=0){var q=a.split(':'),x=pref(q[0]),y=pref(q[1]);return {t:'rng',sh:sr.sh,r1:Math.min(x.r,y.r),c1:Math.min(x.c,y.c),r2:Math.max(x.r,y.r),c2:Math.max(x.c,y.c)};}
  var z=pref(a);return {t:'ref',sh:sr.sh,r:z.r,c:z.c};
 }
 function prim(){
  var t=toks[p++];
  if(!t)throw new Unsup('end');
  if(t.t==='num')return {t:'num',v:t.v};
  if(t.t==='str')return {t:'str',v:t.v};
  if(t.t==='err')return {t:'err',v:t.v};
  if(t.t==='colr'){var sr=splitSheetRef(t.v,curSheet),q=sr.a.split(':');return {t:'rng',sh:sr.sh,r1:1,c1:c2n(q[0].replace(/\$/g,'').toUpperCase()),r2:1048576,c2:c2n(q[1].replace(/\$/g,'').toUpperCase())};}
  if(t.t==='ref'){
   var n=refNode(t.v);
   if(isOp(':')&&n.t==='ref'){p++;var t2=toks[p++];if(!t2||t2.t!=='ref')throw new Unsup('range');var n2=refNode(t2.v);return {t:'rng',sh:n.sh,r1:Math.min(n.r,n2.r),c1:Math.min(n.c,n2.c),r2:Math.max(n.r,n2.r),c2:Math.max(n.c,n2.c)};}
   return n;
  }
  if(t.t==='id'){var u=t.v.toUpperCase();if(u==='TRUE')return {t:'bool',v:true};if(u==='FALSE')return {t:'bool',v:false};throw new Unsup('name');}
  if(t.t==='fn'){
   p++; // (
   var args=[];
   if(isOp(')')){p++;}
   else{for(;;){
     if(isOp(',')||isOp(';')){args.push({t:'empty'});}else args.push(cmp());
     if(isOp(',')||isOp(';')){p++;continue;}
     if(isOp(')')){p++;break;}
     throw new Unsup('syntax');}}
   return {t:'fn',name:t.v.toUpperCase(),args:args};
  }
  if(t.t==='op'&&t.v==='('){var e=cmp();if(!isOp(')'))throw new Unsup('paren');p++;return e;}
  throw new Unsup('syntax');
 }
 var r=cmp();
 if(p<toks.length)throw new Unsup('trailing');
 return r;
}
var pass=0,curPos=[1,1];
function cellVal(shIdx,r,c){
 var sh=sheets[shIdx];if(!sh)throw new XErr('#REF!');loadSheet(sh);
 var cell=sh.cells[K(r,c)];
 if(!cell)return null;
 if(cell.f&&cell.ev!==pass)evalCell(shIdx,cell);
 if(cell.k===null)return null;
 if(cell.k==='e')return {err:cell.v};
 return cell.v;
}
function rangeArr(n){
 var sh=sheets[n.sh];loadSheet(sh);
 var r2=Math.min(n.r2,Math.max(sh.maxR,n.r1)),c2=Math.min(n.c2,Math.max(sh.maxC,n.c1)),out=[];
 for(var r=n.r1;r<=r2;r++){var row=[];for(var c=n.c1;c<=c2;c++)row.push(cellVal(n.sh,r,c));out.push(row);}
 return out;
}
function toNum(v){
 if(v===null||v===undefined||v==='')return 0;
 if(typeof v==='number')return v;
 if(typeof v==='boolean')return v?1:0;
 if(v&&v.err)throw new XErr(v.err);
 var s=String(v).trim();if(s!==''&&isFinite(s))return parseFloat(s);
 var pc=/^(-?[\d.]+)%$/.exec(s);if(pc)return parseFloat(pc[1])/100;
 throw new XErr('#VALUE!');
}
function toStr(v){
 if(v===null||v===undefined)return '';
 if(typeof v==='boolean')return v?'TRUE':'FALSE';
 if(typeof v==='number')return genNum(v);
 if(v&&v.err)throw new XErr(v.err);
 return String(v);
}
function toBool(v){
 if(typeof v==='boolean')return v;if(v===null)return false;if(typeof v==='number')return v!==0;
 if(v&&v.err)throw new XErr(v.err);
 var s=String(v).toUpperCase();if(s==='TRUE')return true;if(s==='FALSE')return false;throw new XErr('#VALUE!');
}
function ev(n,ctx){
 switch(n.t){
  case 'num':case 'str':case 'bool':return n.v;
  case 'empty':return null;
  case 'err':return {err:n.v};
  case 'ref':return cellVal(n.sh,n.r,n.c);
  case 'rng':return {arr:rangeArr(n)};
  case 'un':return -toNum(one(ev(n.a,ctx)));
  case 'pct':return toNum(one(ev(n.a,ctx)))/100;
  case 'bin':{
   var a=one(ev(n.a,ctx)),b=one(ev(n.b,ctx));
   if(a&&a.err)throw new XErr(a.err);if(b&&b.err)throw new XErr(b.err);
   switch(n.op){
    case '+':return toNum(a)+toNum(b);case '-':return toNum(a)-toNum(b);case '*':return toNum(a)*toNum(b);
    case '/':{var d=toNum(b);if(d===0)throw new XErr('#DIV/0!');return toNum(a)/d;}
    case '^':return Math.pow(toNum(a),toNum(b));
    case '&':return toStr(a)+toStr(b);
    default:return compare(a,b,n.op);
   }}
  case 'fn':return callFn(n,ctx);
 }
 throw new Unsup('node');
}
function one(v){if(v&&v.arr)return v.arr.length&&v.arr[0].length?v.arr[0][0]:null;return v;}
function compare(a,b,op){
 var x=a,y=b;
 if(x===null)x=(typeof y==='string')?'':(typeof y==='boolean'?false:0);
 if(y===null)y=(typeof x==='string')?'':(typeof x==='boolean'?false:0);
 var tx=typeof x==='number'?0:typeof x==='string'?1:2,ty=typeof y==='number'?0:typeof y==='string'?1:2,r;
 if(tx!==ty)r=tx<ty?-1:1;
 else if(tx===1){var xs=x.toLowerCase(),ys=y.toLowerCase();r=xs<ys?-1:xs>ys?1:0;}
 else r=x<y?-1:x>y?1:0;
 switch(op){case '=':return r===0;case '<>':return r!==0;case '<':return r<0;case '>':return r>0;case '<=':return r<=0;case '>=':return r>=0;}
}
function flat(args,ctx,onlyRange){
 var out=[];
 args.forEach(function(a){var v=ev(a,ctx);
  if(v&&v.arr){v.arr.forEach(function(row){row.forEach(function(x){out.push({v:x,rng:true});});});}
  else out.push({v:v,rng:false});});
 return out;
}
function nums(args,ctx){
 var o=[];
 flat(args,ctx).forEach(function(it){var v=it.v;
  if(v&&v.err)throw new XErr(v.err);
  if(it.rng){if(typeof v==='number')o.push(v);}
  else{if(v===null)return;o.push(toNum(v));}});
 return o;
}
function crit(c){
 if(typeof c==='number'||typeof c==='boolean')return function(v){return v===c||(typeof v==='number'&&typeof c==='number'&&v===c);};
 var s=String(c===null?'':c),m=/^(<>|<=|>=|=|<|>)?(.*)$/.exec(s),op=m[1]||'=',rhs=m[2];
 var num=rhs!==''&&isFinite(rhs)?parseFloat(rhs):null;
 return function(v){
  if(num!==null&&(typeof v==='number'||(typeof v==='string'&&v!==''&&isFinite(v)))){var vn=typeof v==='number'?v:parseFloat(v);
   switch(op){case '=':return vn===num;case '<>':return vn!==num;case '<':return vn<num;case '>':return vn>num;case '<=':return vn<=num;case '>=':return vn>=num;}}
  if(op==='='||op==='<>'){
   var re=new RegExp('^'+rhs.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\?/g,'.')+'$','i');
   var t=(v===null)?'':String(v);var hit=re.test(t);return op==='='?hit:!hit;}
  if(v===null)return false;
  var vs=String(v).toLowerCase(),rs=rhs.toLowerCase();
  switch(op){case '<':return vs<rs;case '>':return vs>rs;case '<=':return vs<=rs;case '>=':return vs>=rs;}
  return false;};
}
function A(n,i,ctx){return n.args[i]===undefined?undefined:ev(n.args[i],ctx);}
function callFn(n,ctx){
 var f=n.name,g=n.args;
 function a(i){var v=A(n,i,ctx);return one(v);}
 function num(i,d){var v=a(i);if(v===undefined)return d;return toNum(v);}
 switch(f){
  case 'SUM':return nums(g,ctx).reduce(function(x,y){return x+y;},0);
  case 'AVERAGE':{var l=nums(g,ctx);if(!l.length)throw new XErr('#DIV/0!');return l.reduce(function(x,y){return x+y;},0)/l.length;}
  case 'MIN':{var l2=nums(g,ctx);return l2.length?Math.min.apply(null,l2):0;}
  case 'MAX':{var l3=nums(g,ctx);return l3.length?Math.max.apply(null,l3):0;}
  case 'COUNT':return flat(g,ctx).filter(function(it){return typeof it.v==='number'||(!it.rng&&it.v!==null&&isFinite(it.v)&&typeof it.v!=='boolean');}).length;
  case 'COUNTA':return flat(g,ctx).filter(function(it){return it.v!==null;}).length;
  case 'COUNTBLANK':return flat(g,ctx).filter(function(it){return it.v===null||it.v==='';}).length;
  case 'PRODUCT':return nums(g,ctx).reduce(function(x,y){return x*y;},1);
  case 'IF':{var c=a(0);if(c&&c.err)throw new XErr(c.err);if(toBool(c)){return g[1]?ev(g[1],ctx):true;}return g[2]?ev(g[2],ctx):false;}
  case 'IFERROR':{try{var v=a(0);if(v&&v.err)return g[1]?ev(g[1],ctx):'';return v;}catch(e){if(e instanceof XErr)return g[1]?ev(g[1],ctx):'';throw e;}}
  case 'AND':{var r=true;flat(g,ctx).forEach(function(it){if(it.v!==null&&!toBool(it.v))r=false;});return r;}
  case 'OR':{var r2=false;flat(g,ctx).forEach(function(it){if(it.v!==null&&toBool(it.v))r2=true;});return r2;}
  case 'NOT':return !toBool(a(0));
  case 'ABS':return Math.abs(num(0));
  case 'SQRT':{var x=num(0);if(x<0)throw new XErr('#NUM!');return Math.sqrt(x);}
  case 'POWER':return Math.pow(num(0),num(1));
  case 'MOD':{var d=num(1);if(d===0)throw new XErr('#DIV/0!');var m=num(0)%d;if(m!==0&&(m<0)!==(d<0))m+=d;return m;}
  case 'INT':return Math.floor(num(0));
  case 'PI':return Math.PI;
  case 'ROW':{if(!g.length)return curPos[0];var rg0=A(n,0,ctx);if(rg0&&rg0.arr&&g[0].t==='rng')return g[0].r1;if(g[0].t==='ref')return g[0].r;return curPos[0];}
  case 'COLUMN':{if(!g.length)return curPos[1];if(g[0].t==='rng')return g[0].c1;if(g[0].t==='ref')return g[0].c;return curPos[1];}
  case 'ROWS':{var rr0=A(n,0,ctx);return rr0&&rr0.arr?rr0.arr.length:1;}
  case 'COLUMNS':{var cc0=A(n,0,ctx);return cc0&&cc0.arr?(cc0.arr[0]||[]).length:1;}
  case 'ISEVEN':return Math.floor(Math.abs(num(0)))%2===0;
  case 'ISODD':return Math.floor(Math.abs(num(0)))%2===1;
  case 'TRUNC':{var tv=num(0),td0=Math.pow(10,num(1,0));return Math.trunc(tv*td0)/td0;}
  case 'MEDIAN':{var ml=nums(g,ctx).sort(function(a,b){return a-b;});if(!ml.length)throw new XErr('#NUM!');var mi=Math.floor(ml.length/2);return ml.length%2?ml[mi]:(ml[mi-1]+ml[mi])/2;}
  case 'LARGE':case 'SMALL':{var ll=nums([g[0]],ctx).sort(function(a,b){return f==='LARGE'?b-a:a-b;});var kk=num(1);if(kk<1||kk>ll.length)throw new XErr('#NUM!');return ll[kk-1];}
  case 'COUNTIFS':case 'SUMIFS':case 'AVERAGEIFS':{
   var sumR=null,pairs=[];
   if(f!=='COUNTIFS'){sumR=A(n,0,ctx);for(var pi=1;pi+1<g.length;pi+=2)pairs.push([A(n,pi,ctx),crit(one(A(n,pi+1,ctx)))]);}
   else for(var pj=0;pj+1<g.length;pj+=2)pairs.push([A(n,pj,ctx),crit(one(A(n,pj+1,ctx)))]);
   if(!pairs.length||!pairs[0][0]||!pairs[0][0].arr)throw new XErr('#VALUE!');
   var tot2=0,cnt2=0;
   pairs[0][0].arr.forEach(function(row,ri){row.forEach(function(v0,ci){var ok=pairs.every(function(pr){var cv=pr[0].arr[ri]&&pr[0].arr[ri][ci];return pr[1](cv===undefined?null:cv);});
    if(ok){cnt2++;if(sumR&&sumR.arr){var sv0=sumR.arr[ri]&&sumR.arr[ri][ci];if(typeof sv0==='number')tot2+=sv0;}}});});
   if(f==='COUNTIFS')return cnt2;if(f==='SUMIFS')return tot2;if(!cnt2)throw new XErr('#DIV/0!');return tot2/cnt2;}
  case 'EXP':return Math.exp(num(0));
  case 'LN':return Math.log(num(0));
  case 'LOG10':return Math.log10(num(0));
  case 'LOG':return Math.log(num(0))/Math.log(num(1,10));
  case 'SIGN':return Math.sign(num(0));
  case 'ROUND':case 'ROUNDUP':case 'ROUNDDOWN':{var val=num(0),dg=num(1,0),k=Math.pow(10,dg),sg=val<0?-1:1,av=Math.abs(val)*k;
   av=f==='ROUND'?Math.round(av+1e-9):(f==='ROUNDUP'?Math.ceil(av-1e-9):Math.floor(av+1e-9));return sg*av/k;}
  case 'CEILING':{var s2=num(1,1);return s2?Math.ceil(num(0)/s2)*s2:0;}
  case 'FLOOR':{var s3=num(1,1);return s3?Math.floor(num(0)/s3)*s3:0;}
  case 'LEN':return toStr(a(0)).length;
  case 'UPPER':return toStr(a(0)).toUpperCase();
  case 'LOWER':return toStr(a(0)).toLowerCase();
  case 'PROPER':return toStr(a(0)).toLowerCase().replace(/(^|[^a-zA-ZЀ-ӿ])([a-zA-ZЀ-ӿ])/g,function(m0,p1,p2){return p1+p2.toUpperCase();});
  case 'TRIM':return toStr(a(0)).trim().replace(/\s+/g,' ');
  case 'LEFT':return toStr(a(0)).substr(0,num(1,1));
  case 'RIGHT':{var s4=toStr(a(0)),n4=num(1,1);return n4>=s4.length?s4:s4.substr(s4.length-n4);}
  case 'MID':return toStr(a(0)).substr(num(1)-1,num(2));
  case 'CONCATENATE':case 'CONCAT':{var o='';flat(g,ctx).forEach(function(it){o+=toStr(it.v);});return o;}
  case 'REPT':return new Array(Math.max(0,num(1))+1).join(toStr(a(0)));
  case 'SUBSTITUTE':return toStr(a(0)).split(toStr(a(1))).join(toStr(a(2)));
  case 'FIND':{var i1=toStr(a(1)).indexOf(toStr(a(0)),num(2,1)-1);if(i1<0)throw new XErr('#VALUE!');return i1+1;}
  case 'SEARCH':{var i2=toStr(a(1)).toLowerCase().indexOf(toStr(a(0)).toLowerCase(),num(2,1)-1);if(i2<0)throw new XErr('#VALUE!');return i2+1;}
  case 'EXACT':return toStr(a(0))===toStr(a(1));
  case 'VALUE':return toNum(a(0));
  case 'TEXT':{var tv=a(0);if(typeof tv==='string')return tv;return formatValue(toNum(tv),toStr(a(1)));}
  case 'ISBLANK':return a(0)===null;
  case 'ISNUMBER':return typeof a(0)==='number';
  case 'ISTEXT':return typeof a(0)==='string';
  case 'ISERROR':{try{var q=a(0);return !!(q&&q.err);}catch(e){if(e instanceof XErr)return true;throw e;}}
  case 'CHOOSE':{var ix=num(0);if(ix<1||ix>g.length-1)throw new XErr('#VALUE!');return ev(g[ix],ctx);}
  case 'TODAY':{var t=new Date();return Math.floor((Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())-Date.UTC(1899,11,30))/86400000);}
  case 'NOW':{var t2=new Date();return (Date.UTC(t2.getFullYear(),t2.getMonth(),t2.getDate(),t2.getHours(),t2.getMinutes(),t2.getSeconds())-Date.UTC(1899,11,30))/86400000;}
  case 'DATE':return Math.round((Date.UTC(num(0),num(1)-1,num(2))-Date.UTC(1899,11,30))/86400000);
  case 'YEAR':return serialToDate(num(0)).getUTCFullYear();
  case 'MONTH':return serialToDate(num(0)).getUTCMonth()+1;
  case 'DAY':return serialToDate(num(0)).getUTCDate();
  case 'SUMIF':case 'COUNTIF':case 'AVERAGEIF':{
   var rg=A(n,0,ctx);if(!rg||!rg.arr)throw new XErr('#VALUE!');
   var cr=crit(a(1)),sr=(f==='COUNTIF')?rg:(A(n,2,ctx)||rg),tot=0,cnt=0;
   rg.arr.forEach(function(row,ri){row.forEach(function(v,ci){if(cr(v)){cnt++;if(f!=='COUNTIF'){var sv=sr.arr[ri]&&sr.arr[ri][ci];if(typeof sv==='number')tot+=sv;}}});});
   return f==='SUMIF'?tot:f==='COUNTIF'?cnt:(cnt?tot/cnt:(function(){throw new XErr('#DIV/0!');})());}
  case 'SUMPRODUCT':{var ars=g.map(function(x){return ev(x,ctx).arr;});if(!ars[0])return 0;var tt=0;ars[0].forEach(function(row,ri){row.forEach(function(v,ci){var p=1;ars.forEach(function(ar){var z=ar[ri]&&ar[ri][ci];p*=(typeof z==='number'?z:0);});tt+=p;});});return tt;}
  case 'VLOOKUP':case 'HLOOKUP':{
   var key=a(0),tb=A(n,1,ctx);if(!tb||!tb.arr)throw new XErr('#VALUE!');var ci2=num(2)-1,approx=g[3]?toBool(a(3)):true,arr=tb.arr;
   if(f==='HLOOKUP'){arr=arr[0].map(function(_,c0){return arr.map(function(row){return row[c0];});});}
   var hit=-1;
   for(var i3=0;i3<arr.length;i3++){var k=arr[i3][0];
    if(!approx){if(k!==null&&compare(k,key,'='))hit=i3;if(hit>=0)break;}
    else{if(k!==null&&compare(k,key,'<='))hit=i3;else if(k!==null)break;}}
   if(hit<0)throw new XErr('#N/A');if(ci2>=arr[hit].length)throw new XErr('#REF!');return arr[hit][ci2];}
  case 'INDEX':{var tb2=A(n,0,ctx);if(!tb2||!tb2.arr)return tb2;var rr=num(1,1),cc=num(2,1);if(tb2.arr.length===1&&g.length===2){cc=rr;rr=1;}
   var rowv=tb2.arr[rr-1];if(!rowv||rowv[cc-1]===undefined)throw new XErr('#REF!');return rowv[cc-1];}
  case 'MATCH':{var key2=a(0),tb3=A(n,1,ctx),mt=num(2,1);if(!tb3||!tb3.arr)throw new XErr('#N/A');var fl=[];tb3.arr.forEach(function(r){r.forEach(function(v){fl.push(v);});});
   var h2=-1;for(var i4=0;i4<fl.length;i4++){if(mt===0){if(fl[i4]!==null&&compare(fl[i4],key2,'=')){h2=i4;break;}}else if(mt>0){if(fl[i4]!==null&&compare(fl[i4],key2,'<='))h2=i4;else if(fl[i4]!==null)break;}else{if(fl[i4]!==null&&compare(fl[i4],key2,'>='))h2=i4;else break;}}
   if(h2<0)throw new XErr('#N/A');return h2+1;}
 }
 throw new Unsup(f);
}
function evalCell(shIdx,cell){
 if(cell.ev===pass)return;
 cell.ev=pass;
 if(cell.evaluating){throw new XErr('#REF!');}
 cell.evaluating=true;
 try{
  var oldPos=curPos;curPos=cell.pos||[1,1];
  var ast=cell.ast||(cell.ast=parseF(cell.f,shIdx)),v;
  try{v=ev(ast,{});}finally{curPos=oldPos;}
  v=one(v);
  if(v===null||v===undefined)v=0;
  setComputed(cell,v);
 }catch(e){
  if(e instanceof XErr){cell.k='e';cell.v=e.err;}
  else if(e instanceof Unsup){if(cell.k===null||cell.k===undefined){cell.k='e';cell.v='#NAME?';}}
  else throw e;
 }finally{cell.evaluating=false;}
}
function setComputed(cell,v){
 if(typeof v==='number'){cell.k='n';cell.v=v;}
 else if(typeof v==='boolean'){cell.k='b';cell.v=v;}
 else if(v&&v.err){cell.k='e';cell.v=v.err;}
 else{cell.k='s';cell.v=String(v);}
 cell.calc=true;
}
function recalcAll(onlyMissing){
 pass++;
 sheets.forEach(function(sh,i){if(!sh.loaded)return;
  Object.keys(sh.cells).forEach(function(key){var c=sh.cells[key];
   if(c.f&&!c.arr&&(!onlyMissing||c.k===null||c.k===undefined))evalCell(i,c);});});
}
window.__x.recalcAll=recalcAll;
window.__x.evalStr=function(f,si,r,c){var ast=parseF(f,si||0);pass++;var old=curPos;if(r)curPos=[r,c];try{return one(ev(ast,{}));}finally{curPos=old;}};

// ------------------------------------------------------------ tanlash
var NS_MAIN='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
var extendMode=false,hl=[],dirtyFlag=false;
function tbl(){return document.getElementById('g');}
function tdAt(r,c){
 ensureRows(r);var t=tbl();if(!t)return null;var row=t.rows[r];if(!row)return null;
 var sh=sheets[cur];
 var key=K(r,c);
 if(sh.covered[key]){
  for(var i=0;i<sh.merges.length;i++){var m=sh.merges[i];if(r>=m.r1&&r<=m.r2&&c>=m.c1&&c<=m.c2){row=t.rows[m.r1];c=m.c1;break;}}
 }
 for(var j=0;j<row.cells.length;j++)if(row.cells[j].getAttribute('data-c')===String(c))return row.cells[j];
 return null;
}
function effStyle(sh,r,c){
 var cell=sh.cells[K(r,c)];if(cell)return cell.s;
 var ri=sh.rowInfo[r];if(ri&&ri.s!==null&&ri.s!==undefined)return ri.s;
 var ci=sh.cols[c];if(ci&&ci.s)return parseInt(ci.s,10);
 return 0;
}
function clearHl(){hl.forEach(function(td){td.classList.remove('sel');td.classList.remove('rg');});hl=[];
 var a=document.querySelectorAll('th.act');for(var i=0;i<a.length;i++)a[i].classList.remove('act');}
function paintSel(){
 clearHl();if(!sel)return;
 var sh=sheets[cur],t=tbl();
 var r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2);
 var multi=(r2>r1||c2>c1);
 var cnt=0;
 for(var r=r1;r<=r2&&cnt<20000;r++){var row=t.rows[r];if(!row)continue;
  for(var j=0;j<row.cells.length;j++){var td=row.cells[j],c=parseInt(td.getAttribute('data-c')||'0',10);
   if(!c)continue;
   var mm=sh.mergeAt[K(r,c)],ce=mm?mm.c2:c;
   if(ce>=c1&&c<=c2){td.classList.add('rg');hl.push(td);cnt++;}}}
 var a=tdAt(sel.ar,sel.ac);if(a){a.classList.remove('rg');a.classList.add('sel');if(hl.indexOf(a)<0)hl.push(a);}
 var ch=document.querySelector('th[data-h="'+sel.ac+'"]');if(ch)ch.classList.add('act');
 var rh=document.querySelector('th[data-rh="'+sel.ar+'"]');if(rh)rh.classList.add('act');
}
function rawOf(sh,cell){
 if(!cell)return '';
 if(cell.f)return '='+cell.f;
 if(cell.k===null||cell.k===undefined)return '';
 if(cell.k==='n'){var xf=S.xfs[cell.s]||S.xfs[0],code=fmtCode(xf);if(code!=='General'&&isDateCode(splitSections(code)[0]))return formatValue(cell.v,code);return genNum(cell.v);}
 if(cell.k==='b')return cell.v?'TRUE':'FALSE';
 return String(cell.v);
}
function styleInfo(s){
 var xf=S.xfs[s]||S.xfs[0],f=S.fonts[xf.fontId]||{},fl=S.fills[xf.fillId]||{};
 return {b:!!f.b,i:!!f.i,u:!!f.u,s:!!f.s,sz:f.sz||11,color:f.color||'#000000',fill:fl.bg||'',h:xf.h||'',wrap:!!xf.wrap,fmt:fmtCode(xf),font:f.name||'Calibri'};
}
function report(){
 if(!sel)return;
 var sh=sheets[cur],cell=sh.cells[K(sel.ar,sel.ac)],m=sh.mergeAt[K(sel.ar,sel.ac)];
 var r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2);
 var rng=(r1===r2&&c1===c2)?rname(r1,c1):rname(r1,c1)+':'+rname(r2,c2);
 var info=styleInfo(effStyle(sh,sel.ar,sel.ac));
 post('sel',JSON.stringify({ref:rname(sel.ar,sel.ac),range:rng,raw:rawOf(sh,cell),sty:info,merged:!!m,multi:rng.indexOf(':')>=0,undo:undoStack.length,redo:redoStack.length}));
}
function selectCell(r,c,extend){
 var sh=sheets[cur];
 if(extend&&sel){sel.r2=r;sel.c2=c;}
 else{
  var m=sh.mergeAt[K(r,c)];
  sel={r1:r,c1:c,r2:m?m.r2:r,c2:m?m.c2:c,ar:r,ac:c};
 }
 paintSel();report();
}
function onTap(e){
 var el=e.target;
 while(el&&el.id!=='wrap'&&el.tagName!=='TD'&&el.tagName!=='TH')el=el.parentNode;
 if(!el||el.id==='wrap')return;
 var tr=el.parentNode,sh=sheets[cur];
 if(el.tagName==='TD'){
  var r=parseInt(tr.getAttribute('data-r'),10),c=parseInt(el.getAttribute('data-c'),10);
  var same=sel&&!extendMode&&sel.ar===r&&sel.ac===c&&sel.r1===sel.r2&&sel.c1===sel.c2;
  selectCell(r,c,extendMode);
  if(same)post('edit','1');
 }else if(el.hasAttribute('data-h')){
  var cc=parseInt(el.getAttribute('data-h'),10);sel={r1:1,c1:cc,r2:sh.vR,c2:cc,ar:1,ac:cc};paintSel();report();
 }else if(el.hasAttribute('data-rh')){
  var rr=parseInt(el.getAttribute('data-rh'),10);sel={r1:rr,c1:1,r2:rr,c2:sh.vC,ar:rr,ac:1};paintSel();report();
 }
}
document.addEventListener('click',onTap);
window.__x.sel=function(){return sel;};

// ------------------------------------------------------------ o'zgartirishlar
var undoStack=[],redoStack=[];
var sty={dirty:false};
function snap(cell){return cell?JSON.stringify({k:cell.k,v:cell.v,f:cell.f,s:cell.s,arr:cell.arr||undefined,rich:cell.rich||undefined}):null;}
function restore(sh,key,js){
 if(js===null){delete sh.cells[key];return;}
 var o=JSON.parse(js);o.ev=undefined;o.pos=[Math.floor(key/20000),key%20000];sh.cells[key]=o;
}
function markDirty(sh,key){sh.changed=true;(sh.dk||(sh.dk={}))[key]=1;
 var c=sh.cells[key];
 if(c&&c.si){ // umumiy formula ustasi o'zgarsa, barcha bolalar ham aniq yozilishi kerak
  Object.keys(sh.cells).forEach(function(k2){var c2=sh.cells[k2];if(c2.si===c.si)sh.dk[k2]=1;});}
 if(!dirtyFlag){dirtyFlag=true;post('dirty','1');}
}
function beginOp(){return {sh:cur,keys:{},mergesBefore:JSON.stringify(sheets[cur].merges),stylesBefore:null};}
function touch(op,key){var sh=sheets[op.sh];if(!(key in op.keys))op.keys[key]={o:snap(sh.cells[key])};}
function cfRefresh(){var sh=sheets[cur];if(!sh.cf||!sh.cf.length)return;sh.cf.forEach(function(r){r.cache=null;});var t=tbl();if(!t)return;var n=0;for(var r=1;r<t.rows.length&&n<20000;r++){var row=t.rows[r];for(var j=0;j<row.cells.length;j++){var c=parseInt(row.cells[j].getAttribute('data-c')||'0',10);if(c){refreshTd(r,c);n++;}}}}
function endOp(op){
 var sh=sheets[op.sh],any=false;
 Object.keys(op.keys).forEach(function(k){op.keys[k].n=snap(sh.cells[k]);if(op.keys[k].n!==op.keys[k].o)any=true;markDirty(sh,k);});
 op.mergesAfter=JSON.stringify(sh.merges);if(op.mergesAfter!==op.mergesBefore){any=true;sh.mergeChanged=true;sh.changed=true;}
 if(any){undoStack.push(op);if(undoStack.length>100)undoStack.shift();redoStack=[];}
 if(!dirtyFlag&&any){dirtyFlag=true;post('dirty','1');}
}
function rebuildMerges(sh){
 sh.mergeAt={};sh.covered={};
 sh.merges.forEach(function(m){sh.mergeAt[K(m.r1,m.c1)]=m;for(var r=m.r1;r<=m.r2;r++)for(var c=m.c1;c<=m.c2;c++)if(r!==m.r1||c!==m.c1)sh.covered[K(r,c)]=1;});
}
function applyUndo(op,useN){
 if(op.struct){restoreSnap(useN?op.after:op.before);flagDirty();var k0=sel?Object.assign({},sel):null;pass++;recalcAll(false);render();if(k0){sel=k0;paintSel();report();}postSheets();return;}
 var sh=sheets[op.sh];
 Object.keys(op.keys).forEach(function(k){restore(sh,k,useN?op.keys[k].n:op.keys[k].o);markDirty(sh,k);});
 var ms=useN?op.mergesAfter:op.mergesBefore;
 if(ms!==JSON.stringify(sh.merges)){sh.merges=JSON.parse(ms);rebuildMerges(sh);sh.mergeChanged=true;sh.changed=true;}
 if(op.sh!==cur){cur=op.sh;postSheets();}
 pass++;recalcAll(false);
 render();if(sel){paintSel();}report();
}
window.undo=function(){var op=undoStack.pop();if(!op)return;redoStack.push(op);applyUndo(op,false);};
window.redo=function(){var op=redoStack.pop();if(!op)return;undoStack.push(op);applyUndo(op,true);};

// --- uslub (styles.xml) ni klonlash
function sEl(name){return kid(S.root,name);}
function addTo(parentName,el){
 var p=sEl(parentName);
 if(!p){p=S.doc.createElementNS(NS_MAIN,parentName);
  var order=['numFmts','fonts','fills','borders','cellStyleXfs','cellXfs'];var idx=order.indexOf(parentName),after=null;
  for(var i=idx+1;i<order.length&&!after;i++)after=sEl(order[i]);
  if(after)S.root.insertBefore(p,after);else S.root.appendChild(p);}
 p.appendChild(el);sty.dirty=true;
 return kids(p,el.localName).length-1;
}
function ne(n,attrs){var e=S.doc.createElementNS(NS_MAIN,n);if(attrs)for(var k in attrs)e.setAttribute(k,attrs[k]);return e;}
function argb(hex){return 'FF'+hex.replace('#','').toUpperCase();}
function findOrAdd(kind,el,parse,list){
 var ser=new XMLSerializer().serializeToString(el),pe=sEl(kind),items=pe?kids(pe,el.localName):[];
 for(var i=0;i<items.length;i++)if(new XMLSerializer().serializeToString(items[i])===ser)return i;
 var idx=addTo(kind,el);list[idx]=parse(el);return idx;
}
function fontEl(id){var p=sEl('fonts');return p?kids(p,'font')[id]:null;}
function mutFont(id,fn){
 var base=fontEl(id);var el=base?base.cloneNode(true):ne('font');
 if(!base){el.appendChild(ne('sz',{val:'11'}));el.appendChild(ne('name',{val:'Calibri'}));}
 fn(el);
 return findOrAdd('fonts',el,parseFont,S.fonts);
}
function setFlag(el,name,on,attrs){
 var e=kid(el,name);if(e)el.removeChild(e);
 if(on){var n=ne(name,attrs);el.insertBefore(n,el.firstChild);}
}
function derive(xfi,mut){
 var o=JSON.parse(JSON.stringify(S.xfs[xfi]||S.xfs[0]));
 mut(o);
 // mavjud xf larni qidiramiz
 var key=JSON.stringify([o.numFmtId,o.fontId,o.fillId,o.borderId,o.h||'',o.v||'',!!o.wrap,o.indent||0]);
 for(var i=0;i<S.xfs.length;i++){var x=S.xfs[i];if(JSON.stringify([x.numFmtId,x.fontId,x.fillId,x.borderId,x.h||'',x.v||'',!!x.wrap,x.indent||0])===key)return i;}
 var xe=ne('xf',{numFmtId:o.numFmtId,fontId:o.fontId,fillId:o.fillId,borderId:o.borderId,xfId:'0'});
 xe.setAttribute('applyNumberFormat','1');xe.setAttribute('applyFont','1');xe.setAttribute('applyFill','1');xe.setAttribute('applyBorder','1');
 if(o.h||o.v||o.wrap||o.indent){xe.setAttribute('applyAlignment','1');var al=ne('alignment');if(o.h)al.setAttribute('horizontal',o.h);if(o.v)al.setAttribute('vertical',o.v);if(o.wrap)al.setAttribute('wrapText','1');if(o.indent)al.setAttribute('indent',o.indent);xe.appendChild(al);}
 var idx=addTo('cellXfs',xe);S.xfs[idx]=o;return idx;
}
function numFmtId(code){
 for(var k in BUILTIN)if(BUILTIN[k]===code)return parseInt(k,10);
 for(var k2 in S.numFmts)if(S.numFmts[k2]===code)return parseInt(k2,10);
 var max=163;for(var k3 in S.numFmts)if(parseInt(k3,10)>max)max=parseInt(k3,10);
 var id=max+1;S.numFmts[id]=code;addTo('numFmts',ne('numFmt',{numFmtId:id,formatCode:code}));return id;
}
function fillIdFor(hex){
 if(!hex)return 0;
 var el=ne('fill'),pf=ne('patternFill',{patternType:'solid'});pf.appendChild(ne('fgColor',{rgb:argb(hex)}));pf.appendChild(ne('bgColor',{indexed:'64'}));el.appendChild(pf);
 return findOrAdd('fills',el,parseFill,S.fills);
}
function borderIdFor(oldId,sides,spec){
 var base=(function(){var p=sEl('borders');return p?kids(p,'border')[oldId]:null;})();
 var el=base?base.cloneNode(true):ne('border');
 ['left','right','top','bottom'].forEach(function(sd){
  var e=kid(el,sd);
  if(sides.indexOf(sd)>=0){
   var n=ne(sd);if(spec){n.setAttribute('style',spec.st);n.appendChild(ne('color',{rgb:argb(spec.color)}));}
   if(e)el.replaceChild(n,e);else{ // tartibni saqlaymiz
    var order=['left','right','top','bottom','diagonal'],after=null;
    for(var i=order.indexOf(sd)+1;i<order.length&&!after;i++)after=kid(el,order[i]);
    el.insertBefore(n,after);}
  }else if(!e){var n2=ne(sd);var order2=['left','right','top','bottom','diagonal'],aft=null;for(var j=order2.indexOf(sd)+1;j<order2.length&&!aft;j++)aft=kid(el,order2[j]);el.insertBefore(n2,aft);}
 });
 if(!kid(el,'diagonal'))el.appendChild(ne('diagonal'));
 return findOrAdd('borders',el,parseBorder,S.borders);
}
function selCells(){
 if(!sel)return [];
 var sh=sheets[cur],r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2),out=[];
 var maxR=Math.min(r2,Math.max(sh.maxR,r1)+0),maxC=Math.min(c2,Math.max(sh.maxC,c1));
 if(r2-r1>=sh.vR-1)maxR=Math.min(r2,Math.max(sh.maxR,1));
 if(c2-c1>=sh.vC-1)maxC=Math.min(c2,Math.max(sh.maxC,1));
 for(var r=r1;r<=Math.max(maxR,r1);r++)for(var c=c1;c<=Math.max(maxC,c1);c++){if(out.length>20000)return out;out.push({r:r,c:c});}
 return out;
}
function refreshTd(r,c){
 var sh=sheets[cur];if(r>=sh.nextRow)return;var td=tdAt(r,c);if(!td)return;
 var cell=sh.cells[K(r,c)],s=effStyle(sh,r,c),cls=xfClass(s),xf=S.xfs[s]||S.xfs[0];
 if(cell){if(cell.k==='n')cls+=' n';else if(cell.k==='b'||cell.k==='e')cls+=' b';}
 if(cell&&cell.k==='s'&&!xf.wrap&&(!xf.h||xf.h==='general'||xf.h==='left')){var nx=sh.cells[K(r,c+1)];if(!nx||(nx.k===null&&!nx.f))cls+=' sp';}
 var keep=td.classList.contains('sel')?' sel':'',keep2=td.classList.contains('rg')?' rg':'';
 td.className=cls+keep+keep2;
 var base=(cell&&cell.rich&&!cell.f)?cell.rich.html:esc(cellText(sh,cell)),dec=cfDecor(sh,cur,r,c,cell,base);
 var wantHtml=dec?dec.html:base;
 if(td.innerHTML!==wantHtml)td.innerHTML=wantHtml;
 td.style.cssText=(td.style.display==='none'?'display:none;':'')+(dec?dec.style:'');
 document.getElementById('xs').textContent=cssRules.join('\n');
}
window.xstyle=function(op,val){
 if(!sel)return;
 var sh=sheets[cur];
 if(!S.root){post('toast','Uslublar fayli topilmadi');return;}
 var cells=selCells(),o=beginOp(),first=true,newVal=val;
 if(op==='merge'){return doMerge();}
 // "toggle" amallar uchun birinchi katak holatiga qaraymiz
 var ar=effStyle(sh,sel.ar,sel.ac),cur0=styleInfo(ar);
 if(op==='b'||op==='i'||op==='u'||op==='s'||op==='wrap'){newVal=!cur0[op];}
 if(op==='szup'||op==='szdn'){newVal=Math.max(6,Math.min(72,(cur0.sz||11)+(op==='szup'?1:-1)));}
 var r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2);
 var memo={};
 cells.forEach(function(rc){
  var key=K(rc.r,rc.c),s0=effStyle(sh,rc.r,rc.c),mk=s0+'|'+(op==='border'?(rc.r===r1)+','+(rc.r===r2)+','+(rc.c===c1)+','+(rc.c===c2):'');
  var ns=memo[mk];
  if(ns===undefined){
   ns=derive(s0,function(x){
    if(op==='b'||op==='i'||op==='u'||op==='s'||op==='sz'||op==='szup'||op==='szdn'||op==='color'||op==='font'){
     x.fontId=mutFont(x.fontId,function(el){
      if(op==='b')setFlag(el,'b',newVal);
      else if(op==='i')setFlag(el,'i',newVal);
      else if(op==='u')setFlag(el,'u',newVal);
      else if(op==='s')setFlag(el,'strike',newVal);
      else if(op==='sz'||op==='szup'||op==='szdn'){var z=kid(el,'sz');if(!z){z=ne('sz');el.appendChild(z);}z.setAttribute('val',String(newVal));}
      else if(op==='color'){var c=kid(el,'color');var nc=ne('color',{rgb:argb(newVal||'#000000')});if(c)el.replaceChild(nc,c);else el.appendChild(nc);}
      else if(op==='font'){var n=kid(el,'name');if(n)n.setAttribute('val',newVal);else el.appendChild(ne('name',{val:newVal}));var sc=kid(el,'scheme');if(sc)el.removeChild(sc);}
     });
    }else if(op==='fill'){x.fillId=fillIdFor(newVal);}
    else if(op==='halign'){x.h=newVal==='general'?'':newVal;}
    else if(op==='valign'){x.v=newVal;}
    else if(op==='wrap'){x.wrap=!!newVal;}
    else if(op==='indent'){x.indent=Math.max(0,(x.indent||0)+newVal);}
    else if(op==='numfmt'){x.numFmtId=numFmtId(newVal);}
    else if(op==='border'){
     var thin={st:'thin',color:'#000000'},sides=[],spec=thin;
     var isT=rc.r===r1,isB=rc.r===r2,isL=rc.c===c1,isR=rc.c===c2;
     if(newVal==='all')sides=['left','right','top','bottom'];
     else if(newVal==='outer'){if(isL)sides.push('left');if(isR)sides.push('right');if(isT)sides.push('top');if(isB)sides.push('bottom');}
     else if(newVal==='bottom'){if(isB)sides.push('bottom');}
     else if(newVal==='top'){if(isT)sides.push('top');}
     else if(newVal==='left'){if(isL)sides.push('left');}
     else if(newVal==='right'){if(isR)sides.push('right');}
     else if(newVal==='thick'){if(isL)sides.push('left');if(isR)sides.push('right');if(isT)sides.push('top');if(isB)sides.push('bottom');spec={st:'medium',color:'#000000'};}
     else if(newVal==='none'){sides=['left','right','top','bottom'];spec=null;}
     if(sides.length)x.borderId=borderIdFor(x.borderId,sides,spec);
    }
   });
   memo[mk]=ns;
  }
  if(ns===s0&&!sh.cells[key])return;
  touch(o,key);
  var cell=sh.cells[key];if(!cell){cell={k:null,v:null,f:null,s:ns,pos:[rc.r,rc.c]};sh.cells[key]=cell;}else cell.s=ns;
 });
 endOp(o);
 cells.forEach(function(rc){refreshTd(rc.r,rc.c);});
 paintSel();report();
};
function doMerge(){
 var sh=sheets[cur],r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2);
 var o=beginOp();
 var existing=sh.mergeAt[K(r1,c1)];
 if(existing&&existing.r1===r1&&existing.c1===c1&&existing.r2===r2&&existing.c2===c2||(r1===r2&&c1===c2&&existing)){
  var m=existing;sh.merges=sh.merges.filter(function(x){return x!==m;});
 }else if(r1===r2&&c1===c2){return;}
 else{
  // kesishgan birlashmalarni olib tashlaymiz
  sh.merges=sh.merges.filter(function(m){return m.r2<r1||m.r1>r2||m.c2<c1||m.c1>c2;});
  for(var r=r1;r<=r2;r++)for(var c=c1;c<=c2;c++){if(r===r1&&c===c1)continue;var key=K(r,c);if(sh.cells[key]&&(sh.cells[key].k!==null||sh.cells[key].f)){touch(o,key);var cl=sh.cells[key];cl.k=null;cl.v=null;cl.f=null;}}
  sh.merges.push({r1:r1,c1:c1,r2:r2,c2:c2});
 }
 rebuildMerges(sh);endOp(o);
 var keep={r1:sel.r1,c1:sel.c1,r2:sel.r2,c2:sel.c2,ar:sel.ar,ac:sel.ac};
 render();sel=keep;paintSel();report();
}
function parseInput(t){
 var s=t.trim();
 if(s==='')return {k:null,v:null};
 if(/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s))return {k:'n',v:parseFloat(s)};
 if(/^[-+]?\d+,\d{1,2}$/.test(s))return {k:'n',v:parseFloat(s.replace(',','.'))};
 var pc=/^([-+]?\d+([.,]\d+)?)%$/.exec(s);if(pc)return {k:'n',v:parseFloat(pc[1].replace(',','.'))/100,pct:true};
 if(/^(true|false)$/i.test(s))return {k:'b',v:s.toLowerCase()==='true'};
 var dm=/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(s);
 if(dm){var d=parseInt(dm[1],10),m=parseInt(dm[2],10),y=parseInt(dm[3],10);if(d>=1&&d<=31&&m>=1&&m<=12){return {k:'n',v:Math.round((Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000),date:true};}}
 return {k:'s',v:t};
}
window.setCell=function(text,ar,ac){
 var sh=sheets[cur];
 var r=ar||(sel&&sel.ar),c=ac||(sel&&sel.ac);if(!r)return;
 var key=K(r,c),o=beginOp();touch(o,key);
 var cell=sh.cells[key];if(!cell){cell={k:null,v:null,f:null,s:effStyle(sh,r,c),pos:[r,c]};sh.cells[key]=cell;}
 cell.rich=undefined;cell.ev=undefined;cell.ast=null;cell.si=undefined;cell.master=undefined;cell.shf=undefined;cell.arr=undefined;cell.calc=undefined;
 if(text.charAt(0)==='='&&text.length>1){
  cell.f=text.substr(1);cell.k=null;cell.v=null;
 }else{
  var p=parseInput(text);cell.f=null;cell.k=p.k;cell.v=p.v;
  if(p.pct&&fmtCode(S.xfs[cell.s]||S.xfs[0])==='General'&&S.root){cell.s=derive(cell.s,function(x){x.numFmtId=10;});}
  if(p.date&&fmtCode(S.xfs[cell.s]||S.xfs[0])==='General'&&S.root){cell.s=derive(cell.s,function(x){x.numFmtId=14;});}
 }
 pass++;recalcAll(false);
 endOp(o);
 cfRefresh();
 refreshTd(r,c);
 // boshqa formulalar qiymatlari
 var sh2=sheets[cur];
 Object.keys(sh2.cells).forEach(function(k){var cl=sh2.cells[k];if(cl.f){refreshTd(Math.floor(k/20000),k%20000);}});
 paintSel();report();
};
window.clearSel=function(){
 var cells=selCells(),sh=sheets[cur],o=beginOp();
 cells.forEach(function(rc){var key=K(rc.r,rc.c),cl=sh.cells[key];if(cl&&(cl.k!==null||cl.f)){touch(o,key);cl.k=null;cl.v=null;cl.f=null;cl.ev=undefined;}});
 pass++;recalcAll(false);endOp(o);
 cells.forEach(function(rc){refreshTd(rc.r,rc.c);});
 Object.keys(sh.cells).forEach(function(k){var cl=sh.cells[k];if(cl.f)refreshTd(Math.floor(k/20000),k%20000);});
 report();
};
window.autoFn=function(fn){
 if(!sel)return;
 var r1=Math.min(sel.r1,sel.r2),r2=Math.max(sel.r1,sel.r2),c1=Math.min(sel.c1,sel.c2),c2=Math.max(sel.c1,sel.c2);
 if(r1===r2&&c1===c2){post('fx','='+fn+'(');return;}
 var rng=rname(r1,c1)+':'+rname(r2,c2),tr,tc;
 if(c1===c2||r2-r1>=c2-c1){tr=r2+1;tc=c1;}else{tr=r1;tc=c2+1;}
 window.setCell('='+fn+'('+rng+')',tr,tc);
 selectCell(tr,tc,false);
};
window.extend=function(on){extendMode=!!on;};
window.selectSheet=function(i){if(i<0||i>=sheets.length)return;cur=i;sel=null;render();postSheets();post('sel',JSON.stringify({ref:'',range:'',raw:'',sty:styleInfo(0),merged:false,multi:false,undo:undoStack.length,redo:redoStack.length}));};
window.gotoRef=function(a1){var p=pref(a1.replace(/\s/g,''));if(!p)return false;selectCell(p.r,p.c,false);var td=tdAt(p.r,p.c);if(td&&td.scrollIntoView)td.scrollIntoView({block:'center',inline:'center'});return true;};
window.toggleGrid=function(){var t=tbl();if(!t)return;t.classList.toggle('ng');sheets[cur].grid=!t.classList.contains('ng');};
window.findText=function(q,back){
 if(!q)return false;var sh=sheets[cur],ql=q.toLowerCase();
 var keys=Object.keys(sh.cells).map(Number).sort(function(a,b){return a-b;});
 var curK=sel?K(sel.ar,sel.ac):0,found=null,i;
 var list=back?keys.slice().reverse():keys;
 for(i=0;i<list.length;i++){var k=list[i];if(back?k>=curK:k<=curK)continue;if(cellText(sh,sh.cells[k]).toLowerCase().indexOf(ql)>=0){found=k;break;}}
 if(found===null)for(i=0;i<list.length;i++){var k2=list[i];if(cellText(sh,sh.cells[k2]).toLowerCase().indexOf(ql)>=0){found=k2;break;}}
 if(found===null)return false;
 var r=Math.floor(found/20000),c=found%20000;selectCell(r,c,false);var td=tdAt(r,c);if(td&&td.scrollIntoView)td.scrollIntoView({block:'center',inline:'center'});return true;
};
function postSheets(){post('sheets',JSON.stringify({names:sheets.map(function(s){return s.name;}),active:cur,hidden:sheets.map(function(s){return s.state!=='visible';})}));}
window.isDirty=function(){return dirtyFlag;};

// ------------------------------------------------------------ saqlash
function ser(doc){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(doc).replace(/^\s*<\?xml[^>]*\?>\s*/,'');}
function fillCell(d,mk,ce,cell){
 if(cell.s)ce.setAttribute('s',String(cell.s));else ce.removeAttribute('s');
 ce.removeAttribute('t');ce.removeAttribute('cm');ce.removeAttribute('vm');
 while(ce.firstChild)ce.removeChild(ce.firstChild);
 if(cell.f){var fe=mk('f');fe.textContent=cell.f;ce.appendChild(fe);}
 if(cell.k!==null&&cell.k!==undefined){
  var v=mk('v');
  if(cell.k==='n'){if(!isFinite(cell.v)){ce.setAttribute('t','e');v.textContent='#NUM!';}else v.textContent=String(cell.v);ce.appendChild(v);}
  else if(cell.k==='s'){
   if(cell.f){ce.setAttribute('t','str');v.textContent=cell.v;ce.appendChild(v);}
   else if(cell.rich){ce.setAttribute('t','inlineStr');var isx=new DOMParser().parseFromString('<is xmlns="'+NS_MAIN+'">'+cell.rich.xml+'</is>','application/xml').documentElement;ce.appendChild(d.importNode(isx,true));}
   else{ce.setAttribute('t','inlineStr');var is=mk('is'),t=mk('t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=cell.v;is.appendChild(t);ce.appendChild(is);}
  }
  else if(cell.k==='b'){ce.setAttribute('t','b');v.textContent=cell.v?'1':'0';ce.appendChild(v);}
  else if(cell.k==='e'){ce.setAttribute('t','e');v.textContent=cell.v;ce.appendChild(v);}
 }
}

var WS_ORDER=['sheetPr','dimension','sheetViews','sheetFormatPr','cols','sheetData','sheetCalcPr','sheetProtection','protectedRanges','scenarios','autoFilter','sortState','dataConsolidate','customSheetViews','mergeCells','phoneticPr','conditionalFormatting','dataValidations','hyperlinks','printOptions','pageMargins','pageSetup','headerFooter','rowBreaks','colBreaks','customProperties','cellWatches','ignoredErrors','smartTags','drawing','legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','webPublishItems','tableParts','extLst'];
function insertOrdered(ws,el,name){
 var idx=WS_ORDER.indexOf(name),after=null;
 for(var i=idx+1;i<WS_ORDER.length&&!after;i++)after=kid(ws,WS_ORDER[i]);
 ws.insertBefore(el,after);
}
function rowFind(sd,r){var rs=kids(sd,'row');for(var i=0;i<rs.length;i++)if(rs[i].getAttribute('r')===String(r))return rs[i];return null;}
function setRowAttrs(re,ri){
 if(ri.ht!==null&&ri.ht!==undefined){re.setAttribute('ht',String(ri.ht));re.setAttribute('customHeight','1');}else{re.removeAttribute('ht');re.removeAttribute('customHeight');}
 if(ri.hidden)re.setAttribute('hidden','1');else re.removeAttribute('hidden');
 if(ri.s!==null&&ri.s!==undefined){re.setAttribute('s',String(ri.s));re.setAttribute('customFormat','1');}
}
function rebuildSheetData(sh){
 var d=sh.doc,ws=d.documentElement,old=kid(ws,'sheetData');
 function mk(n){return d.createElementNS(NS_MAIN,n);}
 var sd=mk('sheetData'),rows={},maxR=0,maxC=0;
 Object.keys(sh.cells).forEach(function(k){var cl=sh.cells[k];if(!cl||(cl.k===null&&!cl.f&&!cl.s))return;var r=Math.floor(k/20000),c=k%20000;(rows[r]||(rows[r]=[])).push(c);if(r>maxR)maxR=r;if(c>maxC)maxC=c;});
 Object.keys(sh.rowInfo).forEach(function(r){var ri=sh.rowInfo[r];if(ri.ht!==null&&ri.ht!==undefined||ri.hidden||(ri.s!==null&&ri.s!==undefined)||Object.keys(ri.at||{}).length)rows[r]=rows[r]||[];});
 Object.keys(rows).map(Number).sort(function(a,b){return a-b;}).forEach(function(r){
  var re=mk('row');re.setAttribute('r',String(r));var ri=sh.rowInfo[r]||{ht:null,hidden:false,s:null,at:{}};
  Object.keys(ri.at||{}).forEach(function(a){re.setAttribute(a,ri.at[a]);});setRowAttrs(re,ri);
  rows[r].sort(function(a,b){return a-b;}).forEach(function(c){var ce=mk('c');ce.setAttribute('r',rname(r,c));fillCell(d,mk,ce,sh.cells[K(r,c)]);re.appendChild(ce);});
  sd.appendChild(re);
 });
 ws.replaceChild(sd,old);
 var dim=kid(ws,'dimension');if(dim)dim.setAttribute('ref',maxR?'A1:'+rname(maxR,Math.max(1,maxC)):'A1');
}
function writeCols(sh){
 var d=sh.doc,ws=d.documentElement,old=kid(ws,'cols');if(old)ws.removeChild(old);
 var list=[];sh.cols.forEach(function(o,i){if(o&&(o.w>0||o.hidden||o.s))list.push(i);});
 if(!list.length)return;
 var cs=d.createElementNS(NS_MAIN,'cols'),i=0;
 while(i<list.length){
  var a=list[i],o=sh.cols[a],b=a;
  while(i+1<list.length&&list[i+1]===b+1&&(sh.cols[b+1].w===o.w)&&(!!sh.cols[b+1].hidden===!!o.hidden)&&(sh.cols[b+1].s===o.s)){b++;i++;}
  var e=d.createElementNS(NS_MAIN,'col');e.setAttribute('min',String(a));e.setAttribute('max',String(b));
  e.setAttribute('width',String(o.w>0?o.w:(sh.defColW||8.43)));if(o.w>0)e.setAttribute('customWidth','1');
  if(o.hidden)e.setAttribute('hidden','1');if(o.s)e.setAttribute('style',String(o.s));
  cs.appendChild(e);i++;
 }
 insertOrdered(ws,cs,'cols');
}
function writeFilter(sh){
 var d=sh.doc,ws=d.documentElement,old=kid(ws,'autoFilter');
 if(!sh.filter){if(sh.noFilter&&old)ws.removeChild(old);return;}
 if(old)ws.removeChild(old);
 var f=sh.filter,af=d.createElementNS(NS_MAIN,'autoFilter');af.setAttribute('ref',rname(f.hr,f.c1)+':'+rname(f.r2,f.c2));
 Object.keys(f.ex||{}).forEach(function(c){
  var fc=d.createElementNS(NS_MAIN,'filterColumn');fc.setAttribute('colId',String(parseInt(c,10)-f.c1));
  var fs=d.createElementNS(NS_MAIN,'filters'),seen={},blank=false;
  for(var r=f.hr+1;r<=f.r2;r++){var t=cellKeyText(sh,r,parseInt(c,10));if(f.ex[c].indexOf(t)>=0||seen[t])continue;seen[t]=1;if(t==='')blank=true;else{var e=d.createElementNS(NS_MAIN,'filter');e.setAttribute('val',t);fs.appendChild(e);}}
  if(blank)fs.setAttribute('blank','1');
  fc.appendChild(fs);af.appendChild(fc);
 });
 insertOrdered(ws,af,'autoFilter');
}
function logPatch(doc,name,isWb){
 // slog bo'yicha XML dagi havolalarni moslash (klonda)
 slog.forEach(function(op){
  var ws=doc.documentElement;
  if(isWb){
   kids(kid(ws,'definedNames'),'definedName').forEach(function(dn){
    var ls=dn.getAttribute('localSheetId'),own=ls!==null&&sheets[parseInt(ls,10)]?sheets[parseInt(ls,10)].name:'';
    dn.textContent=adjFormula(dn.textContent,own,op);});
   return;
  }
  kids(ws,'conditionalFormatting').forEach(function(g){
   if(name===op.sh){var nq=adjSqref(g.getAttribute('sqref'),op);if(!nq){ws.removeChild(g);return;}g.setAttribute('sqref',nq);}
   kids(g,'cfRule').forEach(function(r){kids(r,'formula').forEach(function(f){f.textContent=adjFormula(f.textContent,name,op);});});
  });
  var dvs=kid(ws,'dataValidations');
  if(dvs){kids(dvs,'dataValidation').forEach(function(v){
    if(name===op.sh){var nq=adjSqref(v.getAttribute('sqref'),op);if(!nq){dvs.removeChild(v);return;}v.setAttribute('sqref',nq);}
    ['formula1','formula2'].forEach(function(n){var f=kid(v,n);if(f)f.textContent=adjFormula(f.textContent,name,op);});});
   var left=kids(dvs,'dataValidation').length;if(!left)ws.removeChild(dvs);else dvs.setAttribute('count',String(left));}
  if(name===op.sh){
   var hl=kid(ws,'hyperlinks');
   if(hl){kids(hl,'hyperlink').forEach(function(h){var nq=adjSqref(h.getAttribute('ref'),op);if(!nq)hl.removeChild(h);else h.setAttribute('ref',nq);});if(!kids(hl,'hyperlink').length)ws.removeChild(hl);}
  }
 });
}
function patchDrawing(path,sheetName){
 var doc=X(D.parts[path]),root=doc.documentElement;
 slog.forEach(function(op){
  if(op.sh!==sheetName)return;
  for(var a=root.firstElementChild;a;a=a.nextElementSibling){
   ['from','to'].forEach(function(nm){var p=kid(a,nm);if(!p)return;var e=kid(p,op.ax==='r'?'row':'col');if(!e)return;
    var ni=adjIdx(parseInt(e.textContent||'0',10)+1,op.at,op.n);if(!ni)ni=Math.max(1,op.at);e.textContent=String(ni-1);});
  }
 });
 return ser(doc);
}
function patchSheet(sh){
 var ws=sh.doc.documentElement,sd=kid(ws,'sheetData');
 var d=sh.doc;
 function mk(n){return d.createElementNS(NS_MAIN,n);}
 var rowEls={};kids(sd,'row').forEach(function(re){rowEls[re.getAttribute('r')]=re;});
 if(sh.struct)rebuildSheetData(sh);
 var keys=sh.struct?[]:Object.keys(sh.dk||{}).map(Number).sort(function(a,b){return a-b;});
 var maxR=0,maxC=0;
 keys.forEach(function(key){
  var r=Math.floor(key/20000),c=key%20000,cell=sh.cells[key],re=rowEls[r];
  if(!re){
   if(!cell)return;
   re=mk('row');re.setAttribute('r',String(r));
   var after=null,rs=kids(sd,'row');
   for(var i=0;i<rs.length;i++){if(parseInt(rs[i].getAttribute('r'),10)>r){after=rs[i];break;}}
   sd.insertBefore(re,after);rowEls[r]=re;
  }
  re.removeAttribute('spans');
  var ref=rname(r,c),ce=null,cs=kids(re,'c');
  for(var j=0;j<cs.length;j++){if(cs[j].getAttribute('r')===ref){ce=cs[j];break;}}
  var empty=!cell||(cell.k===null&&!cell.f&&!cell.s);
  if(empty){if(ce)re.removeChild(ce);return;}
  if(!ce){
   ce=mk('c');ce.setAttribute('r',ref);
   var aft=null;for(var q=0;q<cs.length;q++){var cr=pref(cs[q].getAttribute('r')||'A1');if(cr&&cr.c>c){aft=cs[q];break;}}
   re.insertBefore(ce,aft);
  }
  fillCell(d,mk,ce,cell);
  if(r>maxR)maxR=r;if(c>maxC)maxC=c;
 });
 var dim=kid(ws,'dimension');
 if(dim&&maxR){var cur=(dim.getAttribute('ref')||'A1').split(':'),end=pref(cur[cur.length-1])||{r:1,c:1};
  if(maxR>end.r||maxC>end.c){var st=cur[0];dim.setAttribute('ref',st+':'+rname(Math.max(maxR,end.r),Math.max(maxC,end.c)));}}
 if(sh.mergeChanged){
  var mc=kid(ws,'mergeCells');
  if(mc)ws.removeChild(mc);
  if(sh.merges.length){
   mc=mk('mergeCells');mc.setAttribute('count',String(sh.merges.length));
   sh.merges.forEach(function(m){var e=mk('mergeCell');e.setAttribute('ref',rname(m.r1,m.c1)+':'+rname(m.r2,m.c2));mc.appendChild(e);});
   var order=['sheetData','sheetCalcPr','sheetProtection','protectedRanges','scenarios','autoFilter','sortState','dataConsolidate','customSheetViews'],anchor=null;
   for(var o=order.length-1;o>=0&&!anchor;o--)anchor=kid(ws,order[o]);
   ws.insertBefore(mc,anchor?anchor.nextSibling:null);
  }
 }
 if(sh.rowsChanged&&!sh.struct){var sd2=kid(ws,'sheetData'),rmap={};kids(sd2,'row').forEach(function(e){rmap[e.getAttribute('r')]=e;});Object.keys(sh.rowInfo).forEach(function(r){var ri=sh.rowInfo[r],re=rmap[r];if(!re){if(!(ri.hidden||(ri.ht!==null&&ri.ht!==undefined)))return;re=d.createElementNS(NS_MAIN,'row');re.setAttribute('r',String(r));var after=null,rs=kids(sd2,'row');for(var i2=0;i2<rs.length;i2++){if(parseInt(rs[i2].getAttribute('r'),10)>parseInt(r,10)){after=rs[i2];break;}}sd2.insertBefore(re,after);}setRowAttrs(re,ri);});}
 if(sh.colsChanged)writeCols(sh);
 if(sh.filterChanged)writeFilter(sh);
}
// ------------------------------------------------------------ tuzilma: qator/ustun, o'lcham, saralash, filtr
var slog=[],chartDirty={};
function adjIdx(i,at,n){if(n>0)return i>=at?i+n:i;var k=-n;if(i<at)return i;if(i>=at+k)return i-k;return 0;}
function adjSpan(a,b,at,n){
 if(n>0)return [a>=at?a+n:a,b>=at?b+n:b];
 var k=-n,na=a<at?a:(a>=at+k?a-k:at),nb=b<at?b:(b>=at+k?b-k:at-1);
 return na>nb?null:[na,nb];
}
function adjBox(g,op){
 var s=op.ax==='r'?adjSpan(g.r1,g.r2,op.at,op.n):adjSpan(g.c1,g.c2,op.at,op.n);
 if(!s)return null;
 return op.ax==='r'?{r1:s[0],r2:s[1],c1:g.c1,c2:g.c2}:{c1:s[0],c2:s[1],r1:g.r1,r2:g.r2};
}
var FREF=/"(?:[^"]|"")*"|((?:'(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?::(\$?)([A-Za-z]{1,3})(\$?)(\d+))?(?![A-Za-z0-9_(])/g;
function shName(p){if(!p)return null;p=p.slice(0,-1);if(p.charAt(0)==="'")p=p.slice(1,-1).replace(/''/g,"'");return p;}
function adjFormula(f,owner,op){
 if(!f||f.indexOf(op.ax==='r'?'':'')<0)return f;
 return f.replace(FREF,function(m,sp,d1,c1,d2,r1,d3,c2,d4,r2){
  if(m.charAt(0)==='"')return m;
  var tgt=shName(sp)||owner;if(tgt!==op.sh)return m;
  var a=c2n(c1.toUpperCase()),ra=parseInt(r1,10);
  if(c2===undefined){
   var b1=adjBox({r1:ra,r2:ra,c1:a,c2:a},op);
   return b1?(sp||'')+d1+n2c(b1.c1)+d2+b1.r1:'#REF!';
  }
  var b=c2n(c2.toUpperCase()),rb=parseInt(r2,10);
  var bx=adjBox({r1:Math.min(ra,rb),r2:Math.max(ra,rb),c1:Math.min(a,b),c2:Math.max(a,b)},op);
  if(!bx)return '#REF!';
  return (sp||'')+d1+n2c(bx.c1)+d2+bx.r1+':'+d3+n2c(bx.c2)+d4+bx.r2;
 });
}
function adjSqref(sq,op){
 var out=[];(sq||'').split(/\s+/).filter(Boolean).forEach(function(p){
  var q=p.split(':'),a=pref(q[0]),b=pref(q[q.length-1]);if(!a||!b)return;
  var bx=adjBox({r1:Math.min(a.r,b.r),c1:Math.min(a.c,b.c),r2:Math.max(a.r,b.r),c2:Math.max(a.c,b.c)},op);
  if(bx)out.push(bx.r1===bx.r2&&bx.c1===bx.c2?rname(bx.r1,bx.c1):rname(bx.r1,bx.c1)+':'+rname(bx.r2,bx.c2));});
 return out.join(' ');
}
function xmlDec(s){return s.replace(/&apos;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');}
function xmlEnc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function adjChartXml(xml,op){
 return xml.replace(/(<(?:\w+:)?f>)([^<]*)(<\/(?:\w+:)?f>)/g,function(m,a,t,b){return a+xmlEnc(adjFormula(xmlDec(t),'',op))+b;});
}
function cloneCell(c){return Object.assign({},c);}
function cloneMap(o){var r={};Object.keys(o).forEach(function(k){r[k]=Object.assign({},o[k]);});return r;}
function snapAll(){
 var S0={sheets:[],log:slog.length,charts:{}};
 sheets.forEach(function(sh){
  if(!sh.loaded){S0.sheets.push(null);return;}
  var c={};Object.keys(sh.cells).forEach(function(k){c[k]=cloneCell(sh.cells[k]);});
  S0.sheets.push({cells:c,rowInfo:cloneMap(sh.rowInfo),cols:sh.cols.map(function(x){return x?Object.assign({},x):x;}),merges:JSON.parse(JSON.stringify(sh.merges)),
   cf:(sh.cf||[]).map(function(r){return {ranges:JSON.parse(JSON.stringify(r.ranges)),formulas:r.formulas.slice()};}),
   dr:(sh.drawings||[]).map(function(d){return JSON.stringify({f:d.from,t:d.to});}),maxR:sh.maxR,maxC:sh.maxC,
   flags:{struct:sh.struct,changed:sh.changed,mergeChanged:sh.mergeChanged,colsChanged:sh.colsChanged,rowsChanged:sh.rowsChanged,filter:sh.filter?JSON.parse(JSON.stringify(sh.filter)):null,filterChanged:sh.filterChanged,dk:Object.assign({},sh.dk||{})}});
 });
 Object.keys(chartDirty).forEach(function(p){S0.charts[p]=D.parts[p];});
 return S0;
}
function restoreSnap(S0){
 sheets.forEach(function(sh,i){
  var s=S0.sheets[i];if(!s||!sh.loaded)return;
  sh.cells={};Object.keys(s.cells).forEach(function(k){sh.cells[k]=cloneCell(s.cells[k]);});
  sh.rowInfo=cloneMap(s.rowInfo);sh.cols=s.cols.map(function(x){return x?Object.assign({},x):x;});
  sh.merges=JSON.parse(JSON.stringify(s.merges));rebuildMerges(sh);
  (sh.cf||[]).forEach(function(r,j){if(s.cf[j]){r.ranges=JSON.parse(JSON.stringify(s.cf[j].ranges));r.formulas=s.cf[j].formulas.slice();}r.cache=null;});
  (sh.drawings||[]).forEach(function(d,j){if(s.dr[j]){var o=JSON.parse(s.dr[j]);d.from=o.f;d.to=o.t;}});
  sh.maxR=s.maxR;sh.maxC=s.maxC;
  var f=s.flags;sh.struct=f.struct;sh.changed=true;sh.mergeChanged=f.mergeChanged;sh.colsChanged=f.colsChanged;sh.rowsChanged=f.rowsChanged;sh.filter=f.filter?JSON.parse(JSON.stringify(f.filter)):null;sh.filterChanged=f.filterChanged;sh.dk=Object.assign({},f.dk);
 });
 slog.length=S0.log;
 Object.keys(S0.charts).forEach(function(p){D.parts[p]=S0.charts[p];});
}
function unshare(sh){
 Object.keys(sh.cells).forEach(function(k){var c=sh.cells[k];if(c.si!==undefined||c.master||c.shf){markDirtyRaw(sh,k);c.si=undefined;c.master=undefined;c.shf=undefined;}});
}
function markDirtyRaw(sh,k){sh.changed=true;(sh.dk||(sh.dk={}))[k]=1;}
function flagDirty(){if(!dirtyFlag){dirtyFlag=true;post('dirty','1');}}
function afterStruct(keepSel){
 pass++;recalcAll(false);
 render();
 if(keepSel){sel=keepSel;paintSel();report();}
 postSheets();
}
function doStruct(ax,at,n){
 var sh=sheets[cur];sheets.forEach(loadSheet);
 var before=snapAll(),op={sh:sh.name,ax:ax,at:at,n:n};
 unshare(sh);
 sheets.forEach(function(s){if(s!==sh)unshare(s);});
 // 1. maqsadli varaq: kataklar
 var nc={};
 Object.keys(sh.cells).forEach(function(k){
  var r=Math.floor(k/20000),c=k%20000,i=ax==='r'?r:c,ni=adjIdx(i,at,n);if(!ni)return;
  var cell=sh.cells[k],nr=ax==='r'?ni:r,ncc=ax==='c'?ni:c;cell.pos=[nr,ncc];nc[K(nr,ncc)]=cell;
 });
 sh.cells=nc;
 if(ax==='r'){
  var ri={};Object.keys(sh.rowInfo).forEach(function(r){var ni=adjIdx(parseInt(r,10),at,n);if(ni)ri[ni]=sh.rowInfo[r];});
  sh.rowInfo=ri;sh.maxR=Math.max(1,sh.maxR+n);sh.rowsChanged=true;
 }else{
  var cs=[];sh.cols.forEach(function(x,i){if(!x)return;var ni=adjIdx(i,at,n);if(ni)cs[ni]=x;});
  sh.cols=cs;sh.maxC=Math.max(1,sh.maxC+n);sh.colsChanged=true;
 }
 sh.merges=sh.merges.map(function(m){var b=adjBox(m,op);return b;}).filter(Boolean);rebuildMerges(sh);sh.mergeChanged=true;
 (sh.cf||[]).forEach(function(r){r.ranges=r.ranges.map(function(g){return adjBox(g,op);}).filter(Boolean);r.cache=null;});
 sh.cf=(sh.cf||[]).filter(function(r){return r.ranges.length;});
 (sh.drawings||[]).forEach(function(d){
  [d.from,d.to].forEach(function(p){if(!p)return;
   var key=ax==='r'?'row':'col',ni=adjIdx(p[key]+1,at,n);if(!ni)ni=Math.max(1,at);p[key]=ni-1;});
 });
 if(sh.filter){var fb=adjBox({r1:sh.filter.hr,r2:sh.filter.r2,c1:sh.filter.c1,c2:sh.filter.c2},op);
  if(!fb){sh.filter=null;}else{sh.filter.hr=fb.r1;sh.filter.r2=fb.r2;sh.filter.c1=fb.c1;sh.filter.c2=fb.c2;
   var ex={};Object.keys(sh.filter.ex||{}).forEach(function(c){if(ax==='c'){var nci=adjIdx(parseInt(c,10),at,n);if(nci)ex[nci]=sh.filter.ex[c];}else ex[c]=sh.filter.ex[c];});sh.filter.ex=ex;}
  sh.filterChanged=true;}
 sh.struct=true;sh.changed=true;
 // 2. barcha formulalar
 sheets.forEach(function(s){
  Object.keys(s.cells).forEach(function(k){var cl=s.cells[k];
   if(cl.f){var nf=adjFormula(cl.f,s.name,op);if(nf!==cl.f){cl.f=nf;cl.k=null;cl.ev=undefined;cl.ast=undefined;markDirtyRaw(s,k);}}});
  (s.cf||[]).forEach(function(r){r.formulas=r.formulas.map(function(f){return adjFormula(f,s.name,op);});});
 });
 // 3. diagrammalar
 Object.keys(D.parts).forEach(function(p){if(/^xl\/charts\/chart[^\/]*\.xml$/.test(p)){var nx=adjChartXml(D.parts[p],op);if(nx!==D.parts[p]){D.parts[p]=nx;chartDirty[p]=1;}}});
 slog.push(op);
 flagDirty();
 var after=null;
 var keep=null;
 if(sel){keep=Object.assign({},sel);if(n<0){if(ax==='r'){keep.r2=keep.r1;keep.ar=keep.r1;}else{keep.c2=keep.c1;keep.ac=keep.c1;}}}
 afterStruct(keep);
 after=snapAll();
 undoStack.push({struct:true,before:before,after:after});if(undoStack.length>30)undoStack.shift();redoStack=[];
}
window.insDel=function(ax,mode){
 if(!sel){post('toast','Avval katak tanlang');return;}
 var at=ax==='r'?sel.r1:sel.c1,k=ax==='r'?sel.r2-sel.r1+1:sel.c2-sel.c1+1;
 if(mode==='ins'&&((ax==='r'&&sheets[cur].maxR+k>1048000)||(ax==='c'&&sheets[cur].maxC+k>16000))){post('toast','Hajm chegarasi');return;}
 doStruct(ax,at,mode==='ins'?k:-k);
};
// ---- o'lcham / yashirish
function selSpan(ax){return ax==='r'?[sel.r1,sel.r2]:[sel.c1,sel.c2];}
function sizeOp(fn){
 var sh=sheets[cur],before=snapAll();fn(sh);sh.changed=true;flagDirty();
 var keep=sel?Object.assign({},sel):null;afterStruct(keep);
 undoStack.push({struct:true,before:before,after:snapAll()});redoStack=[];
}
window.setSize=function(ax,v){
 if(!sel){post('toast','Avval katak tanlang');return;}
 v=parseFloat(v);if(!(v>=0))return;var sp=selSpan(ax);
 sizeOp(function(sh){
  for(var i=sp[0];i<=sp[1];i++){
   if(ax==='c'){var o=sh.cols[i]||(sh.cols[i]={w:0,hidden:false,s:null});o.w=v;o.hidden=false;sh.colsChanged=true;}
   else{var ri=sh.rowInfo[i]||(sh.rowInfo[i]={ht:null,hidden:false,s:null,at:{}});ri.ht=v;ri.hidden=false;sh.rowsChanged=true;}
  }});
};
window.autoFit=function(){
 if(!sel){post('toast','Avval katak tanlang');return;}
 var sh=sheets[cur];
 sizeOp(function(sh){
  var cv=document.createElement('canvas').getContext('2d');
  for(var c=sel.c1;c<=sel.c2;c++){
   var mx=0;
   for(var r=1;r<=sh.maxR;r++){var cl=sh.cells[K(r,c)];if(!cl||cl.k===null||cl.k===undefined)continue;
    var xf=S.xfs[cl.s]||S.xfs[0],f=S.fonts[xf.font]||{};cv.font=(f.b?'bold ':'')+(f.sz||11)*4/3+'px Carlito,Calibri,sans-serif';
    var w=cv.measureText(cellText(sh,cl)).width;if(w>mx)mx=w;}
   var o=sh.cols[c]||(sh.cols[c]={w:0,hidden:false,s:null});o.w=Math.max(3,Math.min(80,Math.round((mx+12)/7*10)/10));o.hidden=false;sh.colsChanged=true;
  }});
};
window.hideSel=function(ax,hide){
 if(!sel){post('toast','Avval katak tanlang');return;}
 var sp=selSpan(ax);
 sizeOp(function(sh){
  for(var i=sp[0];i<=sp[1];i++){
   if(ax==='c'){var o=sh.cols[i]||(sh.cols[i]={w:0,hidden:false,s:null});o.hidden=!!hide;sh.colsChanged=true;}
   else{var ri=sh.rowInfo[i]||(sh.rowInfo[i]={ht:null,hidden:false,s:null,at:{}});ri.hidden=!!hide;sh.rowsChanged=true;}
  }});
};
window.showAll=function(){
 sizeOp(function(sh){
  sh.cols.forEach(function(o){if(o)o.hidden=false;});sh.colsChanged=true;
  Object.keys(sh.rowInfo).forEach(function(r){sh.rowInfo[r].hidden=false;});sh.rowsChanged=true;
  if(sh.filter){sh.filter.ex={};}
 });
};
// ---- hudud
function hasVal(sh,r,c){var cl=sh.cells[K(r,c)];return !!cl&&((cl.k!==null&&cl.k!==undefined&&cl.v!=='')||!!cl.f);}
function curRegion(sh,r,c){
 var r1=r,r2=r,c1=c,c2=c,ch=true;
 function rowAny(rr,a,b){for(var x=a;x<=b;x++)if(hasVal(sh,rr,x))return true;return false;}
 function colAny(cc,a,b){for(var y=a;y<=b;y++)if(hasVal(sh,y,cc))return true;return false;}
 var guard=0;
 while(ch&&guard++<2000){ch=false;
  if(r1>1&&rowAny(r1-1,Math.max(1,c1-1),c2+1)){r1--;ch=true;}
  if(r2<sh.maxR&&rowAny(r2+1,Math.max(1,c1-1),c2+1)){r2++;ch=true;}
  if(c1>1&&colAny(c1-1,r1,r2)){c1--;ch=true;}
  if(c2<sh.maxC&&colAny(c2+1,r1,r2)){c2++;ch=true;}
 }
 return {r1:r1,c1:c1,r2:r2,c2:c2};
}
function guessHeader(sh,g){
 if(g.r2<=g.r1)return false;
 var allStr=true,any=false;
 for(var c=g.c1;c<=g.c2;c++){var a=sh.cells[K(g.r1,c)];if(a&&a.k==='n'){allStr=false;break;}if(a&&a.k==='s')any=true;}
 if(!allStr||!any)return false;
 for(var c2=g.c1;c2<=g.c2;c2++){var b=sh.cells[K(g.r1+1,c2)];if(b&&b.k==='n')return true;}
 return true;
}
// ---- saralash
function sortKey(cl){
 if(!cl||cl.k===null||cl.k===undefined||cl.v==='')return {t:9,v:0};
 if(cl.k==='n')return {t:0,v:cl.v};
 if(cl.k==='s')return {t:1,v:String(cl.v).toLowerCase()};
 if(cl.k==='b')return {t:2,v:cl.v?1:0};
 return {t:3,v:String(cl.v)};
}
window.sortSel=function(asc){
 if(!sel){post('toast','Avval katak tanlang');return;}
 var sh=sheets[cur],g;
 if(sel.r1===sel.r2&&sel.c1===sel.c2)g=curRegion(sh,sel.r1,sel.c1);else g={r1:sel.r1,c1:sel.c1,r2:sel.r2,c2:sel.c2};
 var hdr=sh.filter&&sh.filter.hr===g.r1?true:guessHeader(sh,g),top=hdr?g.r1+1:g.r1;
 if(g.r2<=top-0&&g.r2-top<1){post('toast','Saralash uchun kamida 2 qator kerak');return;}
 for(var i=0;i<sh.merges.length;i++){var m=sh.merges[i];if(m.r2>=g.r1&&m.r1<=g.r2&&m.c2>=g.c1&&m.c1<=g.c2){post('toast',"Birlashgan kataklar bilan saralab bo'lmaydi");return;}}
 var kc=Math.min(Math.max(sel.ac,g.c1),g.c2);
 unshare(sh);
 var op=beginOp(),rows=[];
 for(var r=top;r<=g.r2;r++){var arr=[];for(var c=g.c1;c<=g.c2;c++)arr.push(sh.cells[K(r,c)]||null);rows.push({r:r,cells:arr,key:sortKey(sh.cells[K(r,kc)])});}
 var ord=rows.map(function(x,i){return i;});
 ord.sort(function(a,b){
  var x=rows[a].key,y=rows[b].key;
  if(x.t===9||y.t===9){if(x.t===y.t)return a-b;return x.t===9?1:-1;}
  if(x.t!==y.t)return asc?x.t-y.t:y.t-x.t;
  var d=x.v<y.v?-1:(x.v>y.v?1:0);
  return d?(asc?d:-d):a-b;});
 for(var r2=top;r2<=g.r2;r2++)for(var c3=g.c1;c3<=g.c2;c3++)touch(op,K(r2,c3));
 var snapRows=rows;
 ord.forEach(function(oi,ni){
  var src=snapRows[oi],nr=top+ni;
  for(var j=0;j<src.cells.length;j++){
   var key=K(nr,g.c1+j),cl=src.cells[j];
   if(!cl){delete sh.cells[key];continue;}
   var n2=cloneCell(cl);n2.pos=[nr,g.c1+j];n2.ev=undefined;n2.ast=undefined;
   if(n2.f&&src.r!==nr)n2.f=shiftF(n2.f,nr-src.r,0);
   if(n2.f)n2.k=null;
   sh.cells[key]=n2;
  }
 });
 endOp(op);
 pass++;recalcAll(false);var keep=Object.assign({},sel);render();sel=keep;paintSel();report();
};
// ---- filtr
function cellKeyText(sh,r,c){var cl=sh.cells[K(r,c)];return cl&&cl.k!==null&&cl.k!==undefined?cellText(sh,cl):'';}
window.filterInfo=function(){
 if(!sel)return JSON.stringify({err:'Avval katak tanlang'});
 var sh=sheets[cur],g;
 if(sh.filter)g={r1:sh.filter.hr,c1:sh.filter.c1,r2:sh.filter.r2,c2:sh.filter.c2};
 else if(sel.r1===sel.r2&&sel.c1===sel.c2)g=curRegion(sh,sel.r1,sel.c1);else g={r1:sel.r1,c1:sel.c1,r2:sel.r2,c2:sel.c2};
 var c=sel.ac;if(c<g.c1||c>g.c2)return JSON.stringify({err:"Faol katak filtr hududidan tashqarida"});
 var cnt={},order=[];
 for(var r=g.r1+1;r<=g.r2;r++){var t=cellKeyText(sh,r,c);if(!(t in cnt)){cnt[t]=0;order.push(t);}cnt[t]++;}
 order.sort(function(a,b){var x=parseFloat(a),y=parseFloat(b);if(!isNaN(x)&&!isNaN(y))return x-y;return a.localeCompare(b);});
 var ex={};((sh.filter&&sh.filter.ex&&sh.filter.ex[c])||[]).forEach(function(t){ex[t]=1;});
 return JSON.stringify({col:c,name:n2c(c),head:cellKeyText(sh,g.r1,c),vals:order.map(function(t){return {t:t,n:cnt[t],on:!ex[t]};}),active:!!(sh.filter&&sh.filter.ex&&sh.filter.ex[c]&&sh.filter.ex[c].length)});
};
window.applyFilter=function(excl){
 var sh=sheets[cur],list=JSON.parse(excl),c=sel.ac,before=snapAll(),g;
 if(sh.filter)g={r1:sh.filter.hr,c1:sh.filter.c1,r2:sh.filter.r2,c2:sh.filter.c2};
 else if(sel.r1===sel.r2&&sel.c1===sel.c2)g=curRegion(sh,sel.r1,sel.c1);else g={r1:sel.r1,c1:sel.c1,r2:sel.r2,c2:sel.c2};
 if(!sh.filter)sh.filter={hr:g.r1,c1:g.c1,c2:g.c2,r2:g.r2,ex:{}};
 if(list.length)sh.filter.ex[c]=list;else delete sh.filter.ex[c];
 reapplyFilter(sh);
 sh.filterChanged=true;sh.rowsChanged=true;sh.changed=true;flagDirty();
 var keep=Object.assign({},sel);afterStruct(keep);
 undoStack.push({struct:true,before:before,after:snapAll()});redoStack=[];
};
function reapplyFilter(sh){
 var f=sh.filter;if(!f)return;
 for(var r=f.hr+1;r<=f.r2;r++){
  var hide=false;
  Object.keys(f.ex).forEach(function(c){if(hide)return;var t=cellKeyText(sh,r,parseInt(c,10));if(f.ex[c].indexOf(t)>=0)hide=true;});
  var ri=sh.rowInfo[r]||(sh.rowInfo[r]={ht:null,hidden:false,s:null,at:{}});ri.hidden=hide;
 }
}
window.clearFilter=function(){
 var sh=sheets[cur];if(!sh.filter)return;
 var before=snapAll();
 for(var r=sh.filter.hr+1;r<=sh.filter.r2;r++){if(sh.rowInfo[r])sh.rowInfo[r].hidden=false;}
 sh.filter=null;sh.filterChanged=true;sh.rowsChanged=true;sh.changed=true;sh.noFilter=true;flagDirty();
 afterStruct(sel?Object.assign({},sel):null);
 undoStack.push({struct:true,before:before,after:snapAll()});redoStack=[];
};
window.filterOn=function(){var sh=sheets[cur];return !!sh.filter;};
window.toggleFilterBtn=function(){
 var sh=sheets[cur];
 if(sh.filter){window.clearFilter();return;}
 if(!sel){post('toast','Avval katak tanlang');return;}
 var g=(sel.r1===sel.r2&&sel.c1===sel.c2)?curRegion(sh,sel.r1,sel.c1):{r1:sel.r1,c1:sel.c1,r2:sel.r2,c2:sel.c2};
 var before=snapAll();
 sh.filter={hr:g.r1,c1:g.c1,c2:g.c2,r2:g.r2,ex:{}};sh.filterChanged=true;sh.changed=true;flagDirty();
 afterStruct(Object.assign({},sel));
 undoStack.push({struct:true,before:before,after:snapAll()});redoStack=[];
};
function paintFilter(){
 var sh=sheets[cur];if(!sh||!sh.filter)return;
 var f=sh.filter;
 for(var c=f.c1;c<=f.c2;c++){var td=tdAt(f.hr,c);if(td){td.classList.add('fh');if(f.ex&&f.ex[c]&&f.ex[c].length)td.classList.add('fa');}}
}

window.buildParts=function(){
 var parts={},any=false;
 sheets.forEach(function(sh){if(sh.loaded&&(sh.changed||slog.length)){
  if(sh.changed)patchSheet(sh);
  var dc=sh.doc.cloneNode(true);if(slog.length)logPatch(dc,sh.name,false);
  parts[sh.path]=ser(dc);any=any||sh.changed||slog.length>0;
  if(slog.length&&sh.drPath)parts[sh.drPath]=patchDrawing(sh.drPath,sh.name);}});
 Object.keys(chartDirty).forEach(function(p){parts[p]=D.parts[p];any=true;});
 if(sty.dirty&&S.doc){
  ['numFmts','fonts','fills','borders','cellXfs'].forEach(function(n){var e=sEl(n);if(e)e.setAttribute('count',String(e.children.length));});
  parts['xl/styles.xml']=ser(S.doc);any=true;
 }
 if(any&&window.__wbDoc){
  var wb=window.__wbDoc,root=wb.documentElement,cp=kid(root,'calcPr');
  if(!cp){cp=wb.createElementNS(root.namespaceURI,'calcPr');
   var anchor=null,order=['definedNames','externalReferences','functionGroups','sheets'];
   for(var i=0;i<order.length&&!anchor;i++)anchor=kid(root,order[i]);
   root.insertBefore(cp,anchor?anchor.nextSibling:null);}
  cp.setAttribute('fullCalcOnLoad','1');
  var wb2=wb.cloneNode(true);if(slog.length)logPatch(wb2,'',true);
  parts['xl/workbook.xml']=ser(wb2);
 }
 if(D.xls){var all=Object.assign({},D.parts,parts);return JSON.stringify({parts:all,changed:true,full:true});}
 return JSON.stringify({parts:parts,changed:any});
};
window.__x.load=function(){
 try{if(D.err){post('error',D.err);return;}loadStyles();loadBook();if(!sheets.length){post('toast','Varaqlar topilmadi');return;}
  var vis=0;for(var i=0;i<sheets.length;i++)if(sheets[i].state==='visible'){vis=i;break;}
  cur=vis;render();postSheets();post('ready','1');}
 catch(e){post('error',String(e&&e.message||e));}
};
window.__x.load();
})();
