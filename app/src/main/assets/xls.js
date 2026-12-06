// .xls (BIFF8) -> sintetik xlsx qismlari. window.XLSB64 -> window.XDATA
(function(){
'use strict';
function b64u8(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');}
function u16(b,o){return b[o]|(b[o+1]<<8);}
function i16(b,o){var v=u16(b,o);return v>32767?v-65536:v;}
function u32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
function i32(b,o){return b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24);}
function f64(b,o){return new DataView(b.buffer,b.byteOffset+o,8).getFloat64(0,true);}
function n2c(n){var s='';while(n>0){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
// ---------------- CFB
function cfb(b){
 if(!(b[0]===0xD0&&b[1]===0xCF&&b[2]===0x11&&b[3]===0xE0))throw new Error('CFB emas');
 var ss=1<<u16(b,0x1E),ms=1<<u16(b,0x20),nfat=u32(b,0x2C),dir0=u32(b,0x30),cut=u32(b,0x38),mf0=u32(b,0x3C),nmf=u32(b,0x40),dif0=u32(b,0x44),ndif=u32(b,0x48);
 function sec(i){var o=(i+1)*ss;return b.subarray(o,o+ss);}
 var difat=[],i;
 for(i=0;i<109;i++){var v=u32(b,0x4C+i*4);if(v<0xFFFFFFFA)difat.push(v);}
 var d=dif0,g=0;
 while(ndif>0&&d<0xFFFFFFFA&&g++<1000){var s=sec(d);for(i=0;i<ss/4-1;i++){var v2=u32(s,i*4);if(v2<0xFFFFFFFA)difat.push(v2);}d=u32(s,ss-4);}
 var fat=[];difat.slice(0,nfat).forEach(function(f){var s=sec(f);for(var j=0;j<ss/4;j++)fat.push(u32(s,j*4));});
 function chain(st){var out=[],g2=0;while(st<0xFFFFFFFA&&g2++<5000000){out.push(st);st=fat[st];}return out;}
 function read(st,size){var ch=chain(st),out=new Uint8Array(ch.length*ss);ch.forEach(function(c,k){out.set(sec(c),k*ss);});return size!=null?out.subarray(0,size):out;}
 var dirb=read(dir0),ents=[];
 for(i=0;i+128<=dirb.length;i+=128){
  var nl=u16(dirb,i+0x40),nm='';for(var k=0;k<nl/2-1;k++)nm+=String.fromCharCode(u16(dirb,i+k*2));
  ents.push({name:nm,type:dirb[i+0x42],start:u32(dirb,i+0x74),size:u32(dirb,i+0x78)});
 }
 var root=ents[0],mini=null,mfat=null;
 function getStream(e){
  if(e.size<cut){
   if(!mini){mini=read(root.start,root.size);var mb=read(mf0),a=[];for(var j=0;j<mb.length;j+=4)a.push(u32(mb,j));mfat=a;}
   var out=new Uint8Array(e.size),st=e.start,pos=0,g3=0;
   while(st<0xFFFFFFFA&&pos<e.size&&g3++<5000000){var o=st*ms,n=Math.min(ms,e.size-pos);out.set(mini.subarray(o,o+n),pos);pos+=n;st=mfat[st];}
   return out;
  }
  return read(e.start,e.size);
 }
 for(i=0;i<ents.length;i++){if(ents[i].type===2&&(ents[i].name==='Workbook'||ents[i].name==='Book'))return getStream(ents[i]);}
 throw new Error('Workbook oqimi topilmadi');
}
// ---------------- BIFF yozuvlari
function records(b){
 var out=[],o=0;
 while(o+4<=b.length){var id=u16(b,o),len=u16(b,o+2);if(o+4+len>b.length)break;out.push({id:id,o:o,d:b.subarray(o+4,o+4+len)});o+=4+len;}
 return out;
}
function strAt(d,o,cchBytes){ // XLUnicodeString yoki ShortXLUnicodeString
 var cch=cchBytes===2?u16(d,o):d[o];o+=cchBytes;var fl=d[o++],wide=fl&1,rich=fl&8,ext=fl&4,runs=0,eb=0;
 if(rich){runs=u16(d,o);o+=2;}if(ext){eb=u32(d,o);o+=4;}
 var s='';
 for(var i=0;i<cch;i++){if(wide){s+=String.fromCharCode(u16(d,o));o+=2;}else{s+=String.fromCharCode(d[o]);o+=1;}}
 o+=runs*4+eb;
 return {s:s,o:o};
}
function parseSST(recs,idx){
 // idx: SST yozuvi indeksi; ketma-ket CONTINUE larni birlashtirib chegara bayrog'ini hisobga olamiz
 var chunks=[recs[idx].d],j=idx+1;
 while(j<recs.length&&recs[j].id===0x3C){chunks.push(recs[j].d);j++;}
 var ci=0,p=8,cur=chunks[0],total=u32(cur,4),out=[];
 function need(){if(p>=cur.length&&ci+1<chunks.length){ci++;cur=chunks[ci];p=0;return true;}return false;}
 for(var n=0;n<total;n++){
  if(p>=cur.length&&!need())break;
  var cch=u16(cur,p);p+=2;var fl=cur[p++],rich=fl&8,ext=fl&4,wide=fl&1,runs=0,eb=0;
  if(rich){runs=u16(cur,p);p+=2;}if(ext){eb=u32(cur,p);p+=4;}
  var s='',left=cch;
  while(left>0){
   if(p>=cur.length){if(!need())break;wide=cur[p++]&1;}
   var avail=wide?Math.floor((cur.length-p)/2):cur.length-p,take=Math.min(avail,left);
   for(var k=0;k<take;k++){if(wide){s+=String.fromCharCode(u16(cur,p));p+=2;}else{s+=String.fromCharCode(cur[p]);p++;}}
   left-=take;
   if(left>0&&p>=cur.length){if(!need())break;wide=cur[p++]&1;}
  }
  // rich/ext baytlari (chegarani kesib o'tishi mumkin)
  var skip=runs*4+eb;
  while(skip>0){if(p>=cur.length){if(!need())break;}var t=Math.min(skip,cur.length-p);p+=t;skip-=t;}
  out.push(s);
 }
 return out;
}
function rk(v){
 var x;if(v&2){x=(v>>2);}else{var buf=new DataView(new ArrayBuffer(8));buf.setUint32(4,(v&0xFFFFFFFC)>>>0,true);x=buf.getFloat64(0,true);}
 if(v&1)x/=100;return x;
}
var PAL=['000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','800000','008000','000080','808000','800080','008080','C0C0C0','808080','9999FF','993366','FFFFCC','CCFFFF','660066','FF8080','0066CC','CCCCFF','000080','FF00FF','FFFF00','00FFFF','800080','800000','008080','0000FF','00CCFF','CCFFFF','CCFFCC','FFFF99','99CCFF','FF99CC','CC99FF','FFCC99','3366FF','33CCCC','99CC00','FFCC00','FF9900','FF6600','666699','969696','003366','339966','003300','333300','993300','993366','333399','333333'];
var BST=['','thin','medium','dashed','dotted','thick','double','hair','mediumDashed','dashDot','mediumDashDot','dashDotDot','mediumDashDotDot','slantDashDot'];
var PAT=['none','solid','mediumGray','darkGray','lightGray','darkHorizontal','darkVertical','darkDown','darkUp','darkGrid','darkTrellis','lightHorizontal','lightVertical','lightDown','lightUp','lightGrid','lightTrellis','gray125','gray0625'];
var FN={0:'COUNT',1:'IF',2:'ISNA',3:'ISERROR',4:'SUM',5:'AVERAGE',6:'MIN',7:'MAX',8:'ROW',9:'COLUMN',10:'NA',15:'SIN',16:'COS',17:'TAN',18:'ATAN',19:'PI',20:'SQRT',21:'EXP',22:'LN',23:'LOG10',24:'ABS',25:'INT',26:'SIGN',27:'ROUND',28:'LOOKUP',29:'INDEX',30:'REPT',31:'MID',32:'LEN',33:'VALUE',34:'TRUE',35:'FALSE',36:'AND',37:'OR',38:'NOT',39:'MOD',48:'TEXT',63:'RAND',64:'MATCH',65:'DATE',66:'TIME',67:'DAY',68:'MONTH',69:'YEAR',70:'WEEKDAY',71:'HOUR',72:'MINUTE',73:'SECOND',74:'NOW',76:'ROWS',77:'COLUMNS',82:'SEARCH',100:'CHOOSE',101:'HLOOKUP',102:'VLOOKUP',109:'LOG',111:'CHAR',112:'LOWER',113:'UPPER',114:'PROPER',115:'LEFT',116:'RIGHT',117:'EXACT',118:'TRIM',119:'REPLACE',120:'SUBSTITUTE',124:'FIND',126:'ISERR',127:'ISTEXT',128:'ISNUMBER',129:'ISBLANK',183:'PRODUCT',184:'FACT',197:'TRUNC',212:'ROUNDUP',213:'ROUNDDOWN',221:'TODAY',227:'MEDIAN',228:'SUMPRODUCT',325:'LARGE',326:'SMALL',336:'CONCATENATE',337:'POWER',345:'SUMIF',346:'COUNTIF',347:'COUNTBLANK'};
var FIX={0:null,1:null};
var ERR={0:'#NULL!',7:'#DIV/0!',15:'#VALUE!',23:'#REF!',29:'#NAME?',36:'#NUM!',42:'#N/A'};
function qn(n){return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(n)?n:"'"+n.replace(/'/g,"''")+"'";}
// ---------------- formula dekompilyatori (ptg)
function decompile(rg,r0,c0,ctx,sharedBase){
 var st=[],p=0;
 function ref(row,col,rel,mode){ // rel:{r,c}
  var rr,cc;
  if(mode==='n'){rr=rel.r?((r0+i16r(row))&0xFFFF):row;cc=rel.c?((c0+(col<<24>>24))&0xFF):col;}
  else{rr=row;cc=col;}
  return (rel.c?'':'$')+n2c(cc+1)+(rel.r?'':'$')+(rr+1);
 }
 function i16r(v){return v>32767?v-65536:v;}
 function sheetPre(ixti){var nm=ctx.xti[ixti];if(nm===undefined||nm===null)throw new Error('xti');return qn(nm)+'!';}
 while(p<rg.length){
  var t=rg[p++];if(t>=0x20)t=(t&0x1F)|0x20;
  switch(t){
   case 0x03:case 0x04:case 0x05:case 0x06:case 0x07:case 0x08:case 0x09:case 0x0A:case 0x0B:case 0x0C:case 0x0D:case 0x0E:case 0x0F:case 0x10:case 0x11:{
    var ops=['','','','+','-','*','/','^','&','<','<=','=','>=','>','<>',' ',',',':'];
    var b=st.pop(),a=st.pop();if(a===undefined||b===undefined)throw new Error('stack');
    st.push(a+ops[t]+b);break;}
   case 0x12:st.push('+'+st.pop());break;
   case 0x13:st.push('-'+st.pop());break;
   case 0x14:st.push(st.pop()+'%');break;
   case 0x15:st.push('('+st.pop()+')');break;
   case 0x16:st.push('');break;
   case 0x17:{var cch=rg[p],fl=rg[p+1],s='';p+=2;for(var i=0;i<cch;i++){if(fl&1){s+=String.fromCharCode(u16(rg,p));p+=2;}else{s+=String.fromCharCode(rg[p++]);}}st.push('"'+s.replace(/"/g,'""')+'"');break;}
   case 0x19:{
    var at=rg[p],w=u16(rg,p+1);p+=3;
    if(at&0x10){var x=st.pop();st.push('SUM('+x+')');}
    else if(at&0x04){p+=(w+1)*2;}
    break;}
   case 0x1C:st.push(ERR[rg[p]]||'#N/A');p++;break;
   case 0x1D:st.push(rg[p]?'TRUE':'FALSE');p++;break;
   case 0x1E:st.push(String(u16(rg,p)));p+=2;break;
   case 0x1F:{var v=f64(rg,p);p+=8;st.push(String(v));break;}
   case 0x21:{var id=u16(rg,p);p+=2;var nm=FN[id];if(!nm)throw new Error('fn'+id);
    var nargs={1:null};var ar=FNARGS[id];if(ar===undefined)throw new Error('fixargs'+id);
    var args=[];for(var k=0;k<ar;k++)args.unshift(st.pop());st.push(nm+'('+args.join(',')+')');break;}
   case 0x22:{var n=rg[p]&0x7F,id2=u16(rg,p+1)&0x7FFF;p+=3;var nm2=FN[id2];if(!nm2)throw new Error('fn'+id2);
    var a2=[];for(var k2=0;k2<n;k2++)a2.unshift(st.pop());st.push(nm2+'('+a2.join(',')+')');break;}
   case 0x24:{var row=u16(rg,p),col=u16(rg,p+2);p+=4;st.push(ref(row,col&0xFF,{r:!!(col&0x8000),c:!!(col&0x4000)}));break;}
   case 0x25:{var r1=u16(rg,p),r2=u16(rg,p+2),c1=u16(rg,p+4),c2=u16(rg,p+6);p+=8;
    st.push(ref(r1,c1&0xFF,{r:!!(c1&0x8000),c:!!(c1&0x4000)})+':'+ref(r2,c2&0xFF,{r:!!(c2&0x8000),c:!!(c2&0x4000)}));break;}
   case 0x2C:{var rowN=u16(rg,p),colN=u16(rg,p+2);p+=4;st.push(ref(rowN,colN&0xFF,{r:!!(colN&0x8000),c:!!(colN&0x4000)},'n'));break;}
   case 0x2D:{var a1=u16(rg,p),a2b=u16(rg,p+2),b1=u16(rg,p+4),b2=u16(rg,p+6);p+=8;
    st.push(ref(a1,b1&0xFF,{r:!!(b1&0x8000),c:!!(b1&0x4000)},'n')+':'+ref(a2b,b2&0xFF,{r:!!(b2&0x8000),c:!!(b2&0x4000)},'n'));break;}
   case 0x3A:{var ix=u16(rg,p),row3=u16(rg,p+2),col3=u16(rg,p+4);p+=6;st.push(sheetPre(ix)+ref(row3,col3&0xFF,{r:!!(col3&0x8000),c:!!(col3&0x4000)}));break;}
   case 0x3B:{var ix2=u16(rg,p),q1=u16(rg,p+2),q2=u16(rg,p+4),w1=u16(rg,p+6),w2=u16(rg,p+8);p+=10;
    st.push(sheetPre(ix2)+ref(q1,w1&0xFF,{r:!!(w1&0x8000),c:!!(w1&0x4000)})+':'+ref(q2,w2&0xFF,{r:!!(w2&0x8000),c:!!(w2&0x4000)}));break;}
   default:throw new Error('ptg'+t.toString(16));
  }
 }
 if(st.length!==1)throw new Error('stack-end');
 return st[0];
}
// belgilangan argument sonli funksiyalar (ptgFunc)
var FNARGS={2:1,3:1,8:0,9:0,10:0,15:1,16:1,17:1,18:1,19:0,20:1,21:1,22:1,23:1,24:1,25:1,26:1,27:2,30:2,31:3,32:1,33:1,34:0,35:0,38:1,39:2,63:0,65:3,66:3,67:1,68:1,69:1,71:1,72:1,73:1,74:0,76:1,77:1,111:1,112:1,113:1,114:1,117:2,118:1,119:4,126:1,127:1,128:1,129:1,184:1,197:1,212:2,213:2,221:0,337:2,346:2,347:1};
// ---------------- asosiy
function convert(b64){
 var wb=cfb(b64u8(b64)),recs=records(wb);
 if(!recs.length||recs[0].id!==0x809)throw new Error('BIFF boshlanishi topilmadi');
 var ver=u16(recs[0].d,0);if(ver!==0x600)throw new Error('Excel 5.0/95 (BIFF5) formati qo\'llab-quvvatlanmaydi');
 var palette=PAL.slice(),fonts=[],formats={},xfs=[],sst=[],bounds=[],xtiRaw=[],date1904=false,gi=0;
 // global qism
 for(gi=0;gi<recs.length;gi++){
  var rc=recs[gi],d=rc.d;
  if(rc.id===0x2F)throw new Error('Fayl parol bilan himoyalangan');
  if(rc.id===0xFC)sst=parseSST(recs,gi);
  else if(rc.id===0x92){var n=u16(d,0);for(var i=0;i<n&&2+i*4+3<=d.length;i++)palette[8+i]=('0'+d[2+i*4].toString(16)).slice(-2)+('0'+d[3+i*4].toString(16)).slice(-2)+('0'+d[4+i*4].toString(16)).slice(-2);for(var k=0;k<8;k++)palette[k]=palette[8+k];}
  else if(rc.id===0x31){var nm=strAt(d,14,1).s;fonts.push({h:u16(d,0)/20,it:!!(u16(d,2)&2),st:!!(u16(d,2)&8),ic:u16(d,4),b:u16(d,6)>=700,sup:u16(d,8),u:d[10],name:nm});}
  else if(rc.id===0x41E){formats[u16(d,0)]=strAt(d,2,2).s;}
  else if(rc.id===0xE0){xfs.push({font:u16(d,0),fmt:u16(d,2),type:u16(d,4),al:d[6],ind:d[8]&15,
    bl:u16(d,10)&15,br:(u16(d,10)>>4)&15,bt:(u16(d,10)>>8)&15,bb:(u16(d,10)>>12)&15,
    cl:u16(d,12)&127,cr:(u16(d,12)>>7)&127,ct:u32(d,14)&127,cb:(u32(d,14)>>7)&127,pat:(u32(d,14)>>26)&63,fg:u16(d,18)&127,bg:(u16(d,18)>>7)&127});}
  else if(rc.id===0x85){var st0=d[4],dt=d[5];bounds.push({pos:u32(d,0),state:st0,type:dt,name:strAt(d,6,1).s});}
  else if(rc.id===0x22){date1904=!!u16(d,0);}
  else if(rc.id===0x17){var cx=u16(d,0);for(var x=0;x<cx;x++)xtiRaw.push({sb:u16(d,2+x*6),a:u16(d,4+x*6),b:u16(d,6+x*6)});}
  else if(rc.id===0x0A&&gi>0)break;
 }
 function fontOf(i){return fonts[i>=4?i-1:i]||fonts[0]||{h:11,name:'Calibri'};}
 function color(ic){if(ic===undefined||ic===0x7FFF||ic>=64)return ic===65?'FFFFFFFF':'FF000000';var c=palette[ic];return c?'FF'+c:'FF000000';}
 var xti=xtiRaw.map(function(x){return x.sb===0||x.sb===1?(bounds[x.a]?bounds[x.a].name:null):null;});
 // styles.xml
 var numFmts=[],fmtMap={};
 var fontsX=fonts.map(function(f){
  return '<font>'+(f.b?'<b/>':'')+(f.it?'<i/>':'')+(f.st?'<strike/>':'')+(f.u?'<u'+(f.u===2||f.u===0x22?' val="double"':'')+'/>':'')+(f.sup===1?'<vertAlign val="superscript"/>':(f.sup===2?'<vertAlign val="subscript"/>':''))+'<sz val="'+(f.h||11)+'"/><color rgb="'+color(f.ic)+'"/><name val="'+esc(f.name||'Calibri')+'"/></font>';});
 // 4-indeks bo'sh shrift tashlanadi: xlsx da ketma-ket; xf.font ni qayta xaritalaymiz
 if(!fontsX.length)fontsX.push('<font><sz val="11"/><name val="Calibri"/></font>');
 var fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'],fillMap={},borders=[],bordMap={};
 function addBorder(x){
  function side(n,st,ic){if(!st||!BST[st])return '<'+n+'/>';return '<'+n+' style="'+BST[st]+'"><color rgb="'+color(ic)+'"/></'+n+'>';}
  var xml='<border>'+side('left',x.bl,x.cl)+side('right',x.br,x.cr)+side('top',x.bt,x.ct)+side('bottom',x.bb,x.cb)+'<diagonal/></border>';
  if(bordMap[xml]===undefined){bordMap[xml]=borders.length;borders.push(xml);}return bordMap[xml];
 }
 addBorder({});
 function addFill(x){
  if(!x.pat)return 0;
  var pn=PAT[x.pat]||'solid',fgv=x.pat===1?x.fg:x.fg,bgv=x.bg;
  var xml='<fill><patternFill patternType="'+pn+'"><fgColor rgb="'+color(fgv)+'"/><bgColor rgb="'+color(bgv)+'"/></patternFill></fill>';
  if(fillMap[xml]===undefined){fillMap[xml]=fills.length;fills.push(xml);}return fillMap[xml];
 }
 var HA=['general','left','center','right','fill','justify','centerContinuous','distributed'],VA=['top','center','bottom','justify','distributed'];
 var xfX=xfs.map(function(x){
  var fid=x.fmt;if(fid>=164){if(fmtMap[fid]===undefined){fmtMap[fid]=fid;numFmts.push('<numFmt numFmtId="'+fid+'" formatCode="'+esc(formats[fid]||'General')+'"/>');}}
  else if(fid>49)fid=0;
  var fnt=x.font>=4?x.font-1:x.font;if(fnt>=fontsX.length)fnt=0;
  var ha=x.al&7,va=(x.al>>4)&7,wr=x.al&8;
  var al='<alignment'+(ha?' horizontal="'+HA[ha]+'"':'')+' vertical="'+(VA[va]||'bottom')+'"'+(wr?' wrapText="1"':'')+(x.ind?' indent="'+x.ind+'"':'')+'/>';
  return '<xf numFmtId="'+fid+'" fontId="'+fnt+'" fillId="'+addFill(x)+'" borderId="'+addBorder(x)+'" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">'+al+'</xf>';
 });
 if(!xfX.length)xfX.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
 var styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
  (numFmts.length?'<numFmts count="'+numFmts.length+'">'+numFmts.join('')+'</numFmts>':'')+
  '<fonts count="'+fontsX.length+'">'+fontsX.join('')+'</fonts><fills count="'+fills.length+'">'+fills.join('')+'</fills><borders count="'+borders.length+'">'+borders.join('')+'</borders>'+
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+xfX.length+'">'+xfX.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 // varaqlar
 var sheetsOut=[],ctx={xti:xti};
 bounds.forEach(function(bd){
  if(bd.type!==0)return;
  var o=bd.pos,depth=0,cells={},rowsInfo={},cols=[],merges=[],defW=null,grid=true,frozen=false,pane=null,shared={},pend=[],lastF=null,maxR=0,maxC=0;
  var sRecs=[];
  // yozuvlarni o'qish (BOF dan EOF gacha)
  while(o+4<=wb.length){
   var id=u16(wb,o),len=u16(wb,o+2),dd=wb.subarray(o+4,o+4+len);o+=4+len;
   if(id===0x809){depth++;continue;}
   if(id===0x0A){depth--;if(depth<=0)break;continue;}
   if(depth!==1)continue;
   sRecs.push({id:id,d:dd});
  }
  function put(r,c,o2){o2.r=r;o2.c=c;cells[r*20000+c]=o2;if(r>maxR)maxR=r;if(c>maxC)maxC=c;}
  for(var q=0;q<sRecs.length;q++){
   var rr=sRecs[q],d2=rr.d;
   switch(rr.id){
    case 0xFD:put(u16(d2,0),u16(d2,2),{s:u16(d2,4),t:'s',v:u32(d2,6)});break;
    case 0x203:put(u16(d2,0),u16(d2,2),{s:u16(d2,4),t:'n',v:f64(d2,6)});break;
    case 0x27E:put(u16(d2,0),u16(d2,2),{s:u16(d2,4),t:'n',v:rk(u32(d2,6))});break;
    case 0xBD:{var row=u16(d2,0),c0=u16(d2,2),cn=(d2.length-6)/6;for(var k=0;k<cn;k++)put(row,c0+k,{s:u16(d2,4+k*6),t:'n',v:rk(u32(d2,6+k*6))});break;}
    case 0x201:put(u16(d2,0),u16(d2,2),{s:u16(d2,4),t:'z'});break;
    case 0xBE:{var row2=u16(d2,0),c02=u16(d2,2),cn2=(d2.length-6)/2;for(var k2=0;k2<cn2;k2++)put(row2,c02+k2,{s:u16(d2,4+k2*2),t:'z'});break;}
    case 0x205:{var isE=d2[7];put(u16(d2,0),u16(d2,2),isE?{s:u16(d2,4),t:'e',v:ERR[d2[6]]||'#N/A'}:{s:u16(d2,4),t:'b',v:d2[6]});break;}
    case 0x204:put(u16(d2,0),u16(d2,2),{s:u16(d2,4),t:'t',v:strAt(d2,6,2).s});break;
    case 0x06:{
     var fr=u16(d2,0),fc=u16(d2,2),cell={s:u16(d2,4)},cce=u16(d2,20),rg=d2.subarray(22,22+cce);
     if(d2[12]===0xFF&&d2[13]===0xFF){
      var kind=d2[6];
      if(kind===0){cell.t='fstr';cell.v='';lastF=cell;}
      else if(kind===1){cell.t='fb';cell.v=d2[8];}
      else if(kind===2){cell.t='fe';cell.v=ERR[d2[8]]||'#N/A';}
      else {cell.t='fstr';cell.v='';}
     }else{cell.t='fn';cell.v=f64(d2,6);}
     cell.rg=rg;put(fr,fc,cell);pend.push(cell);break;}
    case 0x207:if(lastF){lastF.v=strAt(d2,0,2).s;lastF=null;}break;
    case 0x4BC:{var sr=u16(d2,0),sc=d2[4],cc2=u16(d2,8);shared[sr+','+sc]=d2.subarray(10,10+cc2);break;}
    case 0x7D:{var a=u16(d2,0),bb=u16(d2,2),w=u16(d2,4),fl=u16(d2,8);for(var cx=a;cx<=Math.min(bb,a+300);cx++)cols[cx]={w:w/256,hidden:!!(fl&1),s:u16(d2,6)};break;}
    case 0x208:{var rn=u16(d2,0),ht=u16(d2,6),gb=u16(d2,12);rowsInfo[rn]={ht:(ht&0x8000)?null:ht/20,hidden:!!(gb&0x20),custom:!!(gb&0x40),s:(gb&0x80)?u16(d2,14):null};break;}
    case 0xE5:{var nmc=u16(d2,0);for(var m=0;m<nmc;m++)merges.push([u16(d2,2+m*8),u16(d2,4+m*8),u16(d2,6+m*8),u16(d2,8+m*8)]);break;}
    case 0x55:defW=u16(d2,0);break;
    case 0x23E:{var g=u16(d2,0);grid=!!(g&2);frozen=!!(g&8);break;}
    case 0x41:pane={x:u16(d2,0),y:u16(d2,2)};break;
   }
  }
  // formulalar
  pend.forEach(function(cl){
   var rg=cl.rg;
   if(rg&&rg.length){
    try{
     if(rg[0]===0x01&&rg.length>=5){var sh=shared[u16(rg,1)+','+u16(rg,3)];if(sh)cl.f=decompile(sh,cl.r,cl.c,ctx,true);}
     else cl.f=decompile(rg,cl.r,cl.c,ctx);
    }catch(e){cl.f=null;}
   }
   delete cl.rg;
  });
  var x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:'+n2c(maxC+1)+(maxR+1)+'"/><sheetViews><sheetView'+(grid?'':' showGridLines="0"')+' workbookViewId="0">'+
   (frozen&&pane&&(pane.x||pane.y)?'<pane'+(pane.x?' xSplit="'+pane.x+'"':'')+(pane.y?' ySplit="'+pane.y+'"':'')+' topLeftCell="'+n2c(pane.x+1)+(pane.y+1)+'" state="frozen"/>':'')+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"'+(defW?' defaultColWidth="'+(defW+0.7109375)+'"':'')+'/>';
  var cl2=[];cols.forEach(function(c,i){if(c)cl2.push('<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+c.w.toFixed(4)+'" customWidth="1"'+(c.hidden?' hidden="1"':'')+(c.s?' style="'+c.s+'"':'')+'/>');});
  if(cl2.length)x+='<cols>'+cl2.join('')+'</cols>';
  var rowsK={};Object.keys(cells).forEach(function(k){var r=Math.floor(k/20000);(rowsK[r]||(rowsK[r]=[])).push(+k%20000);});
  Object.keys(rowsInfo).forEach(function(r){if(rowsInfo[r].custom||rowsInfo[r].hidden)rowsK[r]=rowsK[r]||[];});
  x+='<sheetData>';
  Object.keys(rowsK).map(Number).sort(function(a,b){return a-b;}).forEach(function(r){
   var ri=rowsInfo[r]||{};
   x+='<row r="'+(r+1)+'"'+(ri.ht!=null&&ri.custom?' ht="'+ri.ht+'" customHeight="1"':'')+(ri.hidden?' hidden="1"':'')+'>';
   rowsK[r].sort(function(a,b){return a-b;}).forEach(function(c){
    var cl=cells[r*20000+c],ref=n2c(c+1)+(r+1),sa=' s="'+(cl.s||0)+'"';
    if(cl.t==='z'){x+='<c r="'+ref+'"'+sa+'/>';return;}
    var fx=cl.f?'<f>'+esc(cl.f)+'</f>':'';
    if(cl.t==='s'||cl.t==='t'){
     if(cl.t==='s')x+='<c r="'+ref+'"'+sa+' t="s"><v>'+cl.v+'</v></c>';else x+='<c r="'+ref+'"'+sa+' t="inlineStr"><is><t xml:space="preserve">'+esc(cl.v)+'</t></is></c>';
    }else if(cl.t==='n'||cl.t==='fn')x+='<c r="'+ref+'"'+sa+'>'+fx+'<v>'+cl.v+'</v></c>';
    else if(cl.t==='b'||cl.t==='fb')x+='<c r="'+ref+'"'+sa+' t="b">'+fx+'<v>'+(cl.v?1:0)+'</v></c>';
    else if(cl.t==='e'||cl.t==='fe')x+='<c r="'+ref+'"'+sa+' t="e">'+fx+'<v>'+esc(cl.v)+'</v></c>';
    else if(cl.t==='fstr')x+='<c r="'+ref+'"'+sa+' t="str">'+fx+'<v>'+esc(cl.v)+'</v></c>';
   });
   x+='</row>';
  });
  x+='</sheetData>';
  if(merges.length)x+='<mergeCells count="'+merges.length+'">'+merges.map(function(m){return '<mergeCell ref="'+n2c(m[2]+1)+(m[0]+1)+':'+n2c(m[3]+1)+(m[1]+1)+'"/>';}).join('')+'</mergeCells>';
  x+='</worksheet>';
  sheetsOut.push({name:bd.name,state:bd.state,xml:x});
 });
 if(!sheetsOut.length)throw new Error('Varaqlar topilmadi');
 var parts={};
 var ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>';
 var rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
 var wbx='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr'+(date1904?' date1904="1"':'')+'/><sheets>';
 sheetsOut.forEach(function(s,i){
  var n=i+1;parts['xl/worksheets/sheet'+n+'.xml']=s.xml;
  ct+='<Override PartName="/xl/worksheets/sheet'+n+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
  rels+='<Relationship Id="rId'+n+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+n+'.xml"/>';
  wbx+='<sheet name="'+esc(s.name)+'" sheetId="'+n+'"'+(s.state===1?' state="hidden"':(s.state===2?' state="veryHidden"':''))+' r:id="rId'+n+'"/>';
 });
 var k0=sheetsOut.length;
 rels+='<Relationship Id="rId'+(k0+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId'+(k0+2)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>';
 wbx+='</sheets></workbook>';
 ct+='</Types>';
 parts['[Content_Types].xml']=ct;
 parts['_rels/.rels']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 parts['xl/workbook.xml']=wbx;parts['xl/_rels/workbook.xml.rels']=rels;parts['xl/styles.xml']=styles;
 parts['xl/sharedStrings.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="'+sst.length+'" uniqueCount="'+sst.length+'">'+sst.map(function(s){return '<si><t xml:space="preserve">'+esc(s)+'</t></si>';}).join('')+'</sst>';
 return {parts:parts,media:{},xls:true};
}
try{window.XDATA=convert(window.XLSB64);}catch(e){window.XDATA={parts:{},media:{},xls:true,err:String(e&&e.message||e)};}
})();
