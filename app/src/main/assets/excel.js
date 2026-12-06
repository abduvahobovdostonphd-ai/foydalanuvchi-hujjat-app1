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
function loadBook(){
 var wb=X(D.parts['xl/workbook.xml']),root=wb.documentElement;
 var pr=kid(root,'workbookPr');date1904=pr&&(pr.getAttribute('date1904')==='1'||pr.getAttribute('date1904')==='true');
 var rl=D.parts['xl/_rels/workbook.xml.rels'];
 if(rl)kids(X(rl).documentElement,'Relationship').forEach(function(r){RELS[r.getAttribute('Id')]=r.getAttribute('Target');});
 var ss=D.parts['xl/sharedStrings.xml'];
 if(ss)kids(X(ss).documentElement,'si').forEach(function(si){
  var t='';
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
  sh.rowInfo[r]=ri;var cn=0;
  kids(re,'c').forEach(function(ce){
   var ref=ce.getAttribute('r'),rc=ref?pref(ref):null,c;
   if(rc){c=rc.c;}else{c=cn+1;}
   cn=c;
   var t=ce.getAttribute('t'),s=parseInt(ce.getAttribute('s')||'0',10),ve=kid(ce,'v'),fe=kid(ce,'f'),cell={s:s,f:null};
   if(fe){var ft=fe.getAttribute('t');if(ft==='shared'){cell.si=fe.getAttribute('si');if(fe.textContent){cell.f=fe.textContent;cell.master=true;}else cell.shf=true;}else cell.f=fe.textContent;if(ft==='array')cell.arr=true;}
   if(t==='s'){cell.k='s';cell.v=shared[parseInt(ve?ve.textContent:'0',10)]||'';}
   else if(t==='str'){cell.k='s';cell.v=ve?ve.textContent:'';}
   else if(t==='inlineStr'){var is=kid(ce,'is'),tx='';if(is)(function w(e){for(var x=e.firstElementChild;x;x=x.nextElementSibling){if(x.localName==='t')tx+=x.textContent;else if(x.localName==='r')w(x);}})(is);cell.k='s';cell.v=tx;}
   else if(t==='b'){cell.k='b';cell.v=ve&&ve.textContent==='1';}
   else if(t==='e'){cell.k='e';cell.v=ve?ve.textContent:'#N/A';}
   else{if(ve&&ve.textContent!==''){cell.k='n';cell.v=parseFloat(ve.textContent);}else{cell.k=null;cell.v=null;}}
   sh.cells[K(r,c)]=cell;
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
  h.push('<td data-c="'+c+'" class="'+cls+'"'+(m?' colspan="'+(m.c2-m.c1+1)+'" rowspan="'+(m.r2-m.r1+1)+'"':'')+(hid?' style="display:none"':'')+'>'+esc(txt)+'</td>');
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
 h.push('<table id="g"'+(sh.grid?'':' class="ng"')+'><colgroup><col style="width:42px">');
 for(var c=1;c<=maxC;c++){var w=colPx(sh,c);h.push('<col style="width:'+w+'px'+(w===0?';display:none':'')+'">');}
 h.push('</colgroup><tbody><tr class="hr"><th class="cn"></th>');
 for(c=1;c<=maxC;c++)h.push('<th data-h="'+c+'"'+(colPx(sh,c)===0?' style="display:none"':'')+'>'+n2c(c)+'</th>');
 h.push('</tr></tbody></table>');
 document.getElementById('wrap').innerHTML=h.join('');
 sel=null;
 appendRows(CHUNK);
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
var pass=0;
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
  var ast=cell.ast||(cell.ast=parseF(cell.f,shIdx)),v=ev(ast,{});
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
window.__x.evalStr=function(f,si){var ast=parseF(f,si||0);pass++;return one(ev(ast,{}));};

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
function snap(cell){return cell?JSON.stringify({k:cell.k,v:cell.v,f:cell.f,s:cell.s,arr:cell.arr||undefined}):null;}
function restore(sh,key,js){
 if(js===null){delete sh.cells[key];return;}
 var o=JSON.parse(js);o.ev=undefined;sh.cells[key]=o;
}
function markDirty(sh,key){sh.changed=true;(sh.dk||(sh.dk={}))[key]=1;
 var c=sh.cells[key];
 if(c&&c.si){ // umumiy formula ustasi o'zgarsa, barcha bolalar ham aniq yozilishi kerak
  Object.keys(sh.cells).forEach(function(k2){var c2=sh.cells[k2];if(c2.si===c.si)sh.dk[k2]=1;});}
 if(!dirtyFlag){dirtyFlag=true;post('dirty','1');}
}
function beginOp(){return {sh:cur,keys:{},mergesBefore:JSON.stringify(sheets[cur].merges),stylesBefore:null};}
function touch(op,key){var sh=sheets[op.sh];if(!(key in op.keys))op.keys[key]={o:snap(sh.cells[key])};}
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
 var txt=cellText(sh,cell);if(td.textContent!==txt)td.textContent=txt;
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
  var cell=sh.cells[key];if(!cell){cell={k:null,v:null,f:null,s:ns};sh.cells[key]=cell;}else cell.s=ns;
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
 var cell=sh.cells[key];if(!cell){cell={k:null,v:null,f:null,s:effStyle(sh,r,c)};sh.cells[key]=cell;}
 cell.ev=undefined;cell.ast=null;cell.si=undefined;cell.master=undefined;cell.shf=undefined;cell.arr=undefined;cell.calc=undefined;
 if(text.charAt(0)==='='&&text.length>1){
  cell.f=text.substr(1);cell.k=null;cell.v=null;
 }else{
  var p=parseInput(text);cell.f=null;cell.k=p.k;cell.v=p.v;
  if(p.pct&&fmtCode(S.xfs[cell.s]||S.xfs[0])==='General'&&S.root){cell.s=derive(cell.s,function(x){x.numFmtId=10;});}
  if(p.date&&fmtCode(S.xfs[cell.s]||S.xfs[0])==='General'&&S.root){cell.s=derive(cell.s,function(x){x.numFmtId=14;});}
 }
 pass++;recalcAll(false);
 endOp(o);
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
function patchSheet(sh){
 var ws=sh.doc.documentElement,sd=kid(ws,'sheetData');
 var d=sh.doc;
 function mk(n){return d.createElementNS(NS_MAIN,n);}
 var rowEls={};kids(sd,'row').forEach(function(re){rowEls[re.getAttribute('r')]=re;});
 var keys=Object.keys(sh.dk||{}).map(Number).sort(function(a,b){return a-b;});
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
  if(cell.s)ce.setAttribute('s',String(cell.s));else ce.removeAttribute('s');
  ce.removeAttribute('t');ce.removeAttribute('cm');ce.removeAttribute('vm');
  while(ce.firstChild)ce.removeChild(ce.firstChild);
  if(cell.f){var fe=mk('f');fe.textContent=cell.f;ce.appendChild(fe);}
  if(cell.k!==null&&cell.k!==undefined){
   var v=mk('v');
   if(cell.k==='n'){if(!isFinite(cell.v)){ce.setAttribute('t','e');v.textContent='#NUM!';}else v.textContent=String(cell.v);ce.appendChild(v);}
   else if(cell.k==='s'){
    if(cell.f){ce.setAttribute('t','str');v.textContent=cell.v;ce.appendChild(v);}
    else{ce.setAttribute('t','inlineStr');var is=mk('is'),t=mk('t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=cell.v;is.appendChild(t);ce.appendChild(is);}
   }
   else if(cell.k==='b'){ce.setAttribute('t','b');v.textContent=cell.v?'1':'0';ce.appendChild(v);}
   else if(cell.k==='e'){ce.setAttribute('t','e');v.textContent=cell.v;ce.appendChild(v);}
  }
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
}
window.buildParts=function(){
 var parts={},any=false;
 sheets.forEach(function(sh){if(sh.loaded&&sh.changed){patchSheet(sh);parts[sh.path]=ser(sh.doc);any=true;}});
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
  parts['xl/workbook.xml']=ser(wb);
 }
 return JSON.stringify({parts:parts,changed:any});
};
window.__x.load=function(){
 try{loadStyles();loadBook();if(!sheets.length){post('toast','Varaqlar topilmadi');return;}
  var vis=0;for(var i=0;i<sheets.length;i++)if(sheets[i].state==='visible'){vis=i;break;}
  cur=vis;render();postSheets();post('ready','1');}
 catch(e){post('error',String(e&&e.message||e));}
};
window.__x.load();
})();
