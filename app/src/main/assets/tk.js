// Hujjat: vositalar (parol, konvertor). Hammasi qurilmada, internet shart emas.
(function(){
'use strict';
function post(t,d){try{Android.post(t,typeof d==='string'?d:JSON.stringify(d));}catch(e){}}
function fail(e){post('error',String(e&&e.message||e));}
function u8cat(){var n=0,a=arguments,i;for(i=0;i<a.length;i++)n+=a[i].length;var o=new Uint8Array(n),p=0;for(i=0;i<a.length;i++){o.set(a[i],p);p+=a[i].length;}return o;}
function b64(u){var s='',CH=0x8000;for(var i=0;i<u.length;i+=CH)s+=String.fromCharCode.apply(null,u.subarray(i,i+CH));return btoa(s);}
function utf8(s){return new TextEncoder().encode(s);}
function getBytes(name){return fetch('/m/'+encodeURIComponent(name)).then(function(r){if(!r.ok)throw new Error('Fayl o\'qilmadi');return r.arrayBuffer();}).then(function(b){return new Uint8Array(b);});}
function done(name,mime,u8){post('result',{name:name,mime:mime,b64:b64(u8)});}
// ---------------------------------------------------------------- ZIP (saqlash, siqishsiz)
var CRC=null;
function crc32(u){if(!CRC){CRC=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0;}}var c2=0xFFFFFFFF;for(var i=0;i<u.length;i++)c2=CRC[(c2^u[i])&255]^(c2>>>8);return (c2^0xFFFFFFFF)>>>0;}
function zip(files){ // [{name,data:Uint8Array}]
 var parts=[],cd=[],off=0;
 function w16(a,v){a.push(v&255,(v>>8)&255);}function w32(a,v){a.push(v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255);}
 files.forEach(function(f){
  var nm=utf8(f.name),crc=crc32(f.data),h=[];
  w32(h,0x04034b50);w16(h,20);w16(h,0x0800);w16(h,0);w16(h,0x6000);w16(h,0x4F21);w32(h,crc);w32(h,f.data.length);w32(h,f.data.length);w16(h,nm.length);w16(h,0);
  var hb=u8cat(new Uint8Array(h),nm,f.data);parts.push(hb);
  var c=[];w32(c,0x02014b50);w16(c,20);w16(c,20);w16(c,0x0800);w16(c,0);w16(c,0x6000);w16(c,0x4F21);w32(c,crc);w32(c,f.data.length);w32(c,f.data.length);w16(c,nm.length);w16(c,0);w16(c,0);w16(c,0);w16(c,0);w32(c,0);w32(c,off);
  cd.push(u8cat(new Uint8Array(c),nm));off+=hb.length;
 });
 var cdb=u8cat.apply(null,cd),e=[];w32(e,0x06054b50);w16(e,0);w16(e,0);w16(e,files.length);w16(e,files.length);w32(e,cdb.length);w32(e,off);w16(e,0);
 return u8cat.apply(null,parts.concat([cdb,new Uint8Array(e)]));
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');}
// ---------------------------------------------------------------- MD5, RC4, AES-128-CBC (sof JS)
function md5(msg){
 var K=[],S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21],i;
 for(i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)>>>0;
 var l=msg.length,n=((l+8)>>6)+1,b=new Uint8Array(n*64);b.set(msg);b[l]=0x80;
 var dv=new DataView(b.buffer);dv.setUint32(n*64-8,(l*8)>>>0,true);dv.setUint32(n*64-4,Math.floor(l/536870912),true);
 var a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
 for(var o=0;o<n*64;o+=64){
  var M=[];for(i=0;i<16;i++)M[i]=dv.getUint32(o+i*4,true);
  var A=a0,B=b0,C=c0,D=d0;
  for(i=0;i<64;i++){
   var F,g;
   if(i<16){F=(B&C)|(~B&D);g=i;}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;}else if(i<48){F=B^C^D;g=(3*i+5)%16;}else{F=C^(B|~D);g=(7*i)%16;}
   F=(F+A+K[i]+M[g])>>>0;A=D;D=C;C=B;B=(B+((F<<S[i])|(F>>>(32-S[i]))))>>>0;
  }
  a0=(a0+A)>>>0;b0=(b0+B)>>>0;c0=(c0+C)>>>0;d0=(d0+D)>>>0;
 }
 var out=new Uint8Array(16),ov=new DataView(out.buffer);ov.setUint32(0,a0,true);ov.setUint32(4,b0,true);ov.setUint32(8,c0,true);ov.setUint32(12,d0,true);return out;
}
function rc4(key,data){
 var s=new Uint8Array(256),i,j=0,t;for(i=0;i<256;i++)s[i]=i;
 for(i=0;i<256;i++){j=(j+s[i]+key[i%key.length])&255;t=s[i];s[i]=s[j];s[j]=t;}
 var out=new Uint8Array(data.length);i=0;j=0;
 for(var k=0;k<data.length;k++){i=(i+1)&255;j=(j+s[i])&255;t=s[i];s[i]=s[j];s[j]=t;out[k]=data[k]^s[(s[i]+s[j])&255];}
 return out;
}
var SB=null,RCON=[1,2,4,8,16,32,64,128,27,54];
function aesInit(){
 if(SB)return;SB=new Uint8Array(256);
 var p=1,q=1;
 do{p=p^((p<<1)&255)^(p&0x80?0x1B:0);q^=q<<1;q^=q<<2;q^=q<<4;q&=255;if(q&0x80)q^=0x09;
  var x=q^((q<<1)|(q>>7))^((q<<2)|(q>>6))^((q<<3)|(q>>5))^((q<<4)|(q>>4));SB[p]=(x^0x63)&255;}while(p!==1);
 SB[0]=0x63;
}
function aesKeyExp(key){
 aesInit();var w=new Uint8Array(176),i;w.set(key);
 for(i=16;i<176;i+=4){
  var t=[w[i-4],w[i-3],w[i-2],w[i-1]];
  if(i%16===0){t=[SB[t[1]]^RCON[i/16-1],SB[t[2]],SB[t[3]],SB[t[0]]];}
  for(var k=0;k<4;k++)w[i+k]=w[i-16+k]^t[k];
 }
 return w;
}
function xt(a){return ((a<<1)^((a&0x80)?0x1B:0))&255;}
function aesBlock(w,inp){
 var s=new Uint8Array(inp),i,r;
 function ark(r){for(var k=0;k<16;k++)s[k]^=w[r*16+k];}
 ark(0);
 for(r=1;r<=10;r++){
  for(i=0;i<16;i++)s[i]=SB[s[i]];
  var t=new Uint8Array(s);
  s[1]=t[5];s[5]=t[9];s[9]=t[13];s[13]=t[1];s[2]=t[10];s[6]=t[14];s[10]=t[2];s[14]=t[6];s[3]=t[15];s[7]=t[3];s[11]=t[7];s[15]=t[11];
  if(r<10){for(var c=0;c<4;c++){var a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
   s[c*4]=xt(a0)^(xt(a1)^a1)^a2^a3;s[c*4+1]=a0^xt(a1)^(xt(a2)^a2)^a3;s[c*4+2]=a0^a1^xt(a2)^(xt(a3)^a3);s[c*4+3]=(xt(a0)^a0)^a1^a2^xt(a3);}}
  ark(r);
 }
 return s;
}
function aesCbc(key,data){ // PKCS7 + tasodifiy IV (oldiga qo'shiladi)
 var w=aesKeyExp(key),iv=new Uint8Array(16);crypto.getRandomValues(iv);
 var pad=16-data.length%16,p=new Uint8Array(data.length+pad);p.set(data);p.fill(pad,data.length);
 var out=new Uint8Array(16+p.length);out.set(iv);var prev=iv;
 for(var o=0;o<p.length;o+=16){var b=new Uint8Array(16);for(var k=0;k<16;k++)b[k]=p[o+k]^prev[k];prev=aesBlock(w,b);out.set(prev,16+o);}
 return out;
}
window.__tk={md5:md5,rc4:rc4,aesCbc:aesCbc,aesBlock:function(k,b){return aesBlock(aesKeyExp(k),b);},zip:zip};
// ---------------------------------------------------------------- PDF parol (AES-128, V4/R4)
var PAD=new Uint8Array([0x28,0xBF,0x4E,0x5E,0x4E,0x75,0x8A,0x41,0x64,0x00,0x4E,0x56,0xFF,0xFA,0x01,0x08,0x2E,0x2E,0x00,0xB6,0xD0,0x68,0x3E,0x80,0x2F,0x0C,0xA9,0xFE,0x64,0x53,0x69,0x7A]);
function padPw(pw){var b=utf8(pw).subarray(0,32),o=new Uint8Array(32);o.set(b);o.set(PAD.subarray(0,32-b.length),b.length);return o;}
function xorKey(k,i){var o=new Uint8Array(k.length);for(var j=0;j<k.length;j++)o[j]=k[j]^i;return o;}
async function encryptPdf(name,pw){
 if(!pw)throw new Error('Parol bo\'sh');
 var L=PDFLib,bytes=await getBytes(name),doc;
 try{doc=await L.PDFDocument.load(bytes,{ignoreEncryption:false,updateMetadata:false});}
 catch(e){if(/encrypt/i.test(String(e.message)))throw new Error('Bu PDF allaqachon parol bilan himoyalangan');throw e;}
 var ctx=doc.context,P=-4;
 var id0=new Uint8Array(16);crypto.getRandomValues(id0);
 var own=padPw(pw+'#o'+Math.random().toString(36).slice(2,8)); // egasi paroli: foydalanuvchi parolidan farqli
 var h=md5(own),i;for(i=0;i<50;i++)h=md5(h);
 var okey=h.subarray(0,16),O=rc4(okey,padPw(pw));
 for(i=1;i<=19;i++)O=rc4(xorKey(okey,i),O);
 var pb=new Uint8Array(4);new DataView(pb.buffer).setInt32(0,P,true);
 var k=md5(u8cat(padPw(pw),O,pb,id0));for(i=0;i<50;i++)k=md5(k.subarray(0,16));
 var key=k.subarray(0,16);
 var U=rc4(key,md5(u8cat(PAD,id0)));for(i=1;i<=19;i++)U=rc4(xorKey(key,i),U);
 var U32=new Uint8Array(32);U32.set(U);
 function objKey(num,gen){return md5(u8cat(key,new Uint8Array([num&255,(num>>8)&255,(num>>16)&255,gen&255,(gen>>8)&255]),utf8('sAlT'))).subarray(0,16);}
 function hex(u){var s='';for(var j=0;j<u.length;j++)s+=(u[j]<16?'0':'')+u[j].toString(16);return s;}
 var Str=L.PDFString,Hex=L.PDFHexString,Dict=L.PDFDict,Arr=L.PDFArray,Raw=L.PDFRawStream,Cs=L.PDFContentStream,Name=L.PDFName,Num=L.PDFNumber;
 function strBytes(o){return o instanceof Hex?o.asBytes():(function(){var s=o.asString(),u=new Uint8Array(s.length);for(var j=0;j<s.length;j++)u[j]=s.charCodeAt(j)&255;return u;})();}
 function enc(o,ok){
  if(o instanceof Str||o instanceof Hex){return Hex.of(hex(aesCbc(ok,o instanceof Hex?o.asBytes():o.asBytes())));}
  if(o instanceof Dict){o.entries().forEach(function(e){var v=enc(e[1],ok);if(v!==e[1])o.set(e[0],v);});return o;}
  if(o instanceof Arr){for(var j=0;j<o.size();j++){var v=enc(o.get(j),ok);if(v!==o.get(j))o.set(j,v);}return o;}
  return o;
 }
 var n=0;
 ctx.enumerateIndirectObjects().forEach(function(pair){
  var ref=pair[0],obj=pair[1],ok=objKey(ref.objectNumber,ref.generationNumber);
  if(obj instanceof Raw){
   var tp=obj.dict.get(Name.of('Type'));
   if(tp&&tp.toString()==='/XRef')return;
   enc(obj.dict,ok);
   var c=aesCbc(ok,obj.contents);obj.contents=c;obj.dict.set(Name.of('Length'),Num.of(c.length));
  }else if(obj instanceof Cs){
   // pdf-lib ichki oqimi: avval kodlanadi
   var rc=obj.getContents?obj.getContents():null;
   if(rc){enc(obj.dict,ok);}
  }else if(obj instanceof Dict||obj instanceof Arr){enc(obj,ok);}
  else if(obj instanceof Str||obj instanceof Hex){ /* yagona satr obyekti */ }
  n++;
 });
 var enc0=ctx.obj({Filter:'Standard',V:4,R:4,Length:128,P:P,O:Hex.of(hex(O)),U:Hex.of(hex(U32)),
  CF:ctx.obj({StdCF:ctx.obj({CFM:'AESV2',AuthEvent:'DocOpen',Length:16})}),StmF:'StdCF',StrF:'StdCF'});
 var eref=ctx.register(enc0);
 ctx.trailerInfo.Encrypt=eref;
 var idh=Hex.of(hex(id0));ctx.trailerInfo.ID=ctx.obj([idh,idh]);
 var out=await doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false});
 return out;
}
window.tkEncrypt=function(name,pw,outName){encryptPdf(name,pw).then(function(u){done(outName,'application/pdf',u);}).catch(fail);};
// ---------------------------------------------------------------- Rasm -> PDF
window.tkImg2Pdf=function(names,outName){
 (async function(){
  var L=PDFLib,doc=await L.PDFDocument.create();
  for(var i=0;i<names.length;i++){
   post('progress',(i+1)+'/'+names.length);
   var b=await getBytes(names[i]),png=b[0]===0x89&&b[1]===0x50,img=png?await doc.embedPng(b):await doc.embedJpg(b);
   var w=img.width,h=img.height,k=Math.min(1,842/Math.max(w,h)),pw=Math.max(50,w*k),ph=Math.max(50,h*k);
   var pg=doc.addPage([pw,ph]);pg.drawImage(img,{x:0,y:0,width:pw,height:ph});
  }
  doc.setProducer('Hujjat');doc.setCreator('Hujjat');
  done(outName,'application/pdf',await doc.save());
 })().catch(fail);
};
// ---------------------------------------------------------------- pdf.js
function pdfjs(){return new Promise(function(res){if(window.pdfjsLib)res(window.pdfjsLib);else window.addEventListener('pdfjs-ready',function(){res(window.pdfjsLib);});});}
async function openPdf(name,pw){
 var L=await pdfjs();L.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.min.mjs';
 var data=await getBytes(name);
 var o={data:data,wasmUrl:'/pdfjs/wasm/',cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs/standard_fonts/',iccUrl:'/pdfjs/iccs/',isEvalSupported:false,enableXfa:false};
 if(pw)o.password=pw;
 return L.getDocument(o).promise;
}
window.tkPdf2Img=function(name,outBase,pw){
 (async function(){
  var pdf=await openPdf(name,pw),files=[],pad=String(pdf.numPages).length;
  for(var i=1;i<=pdf.numPages;i++){
   post('progress',i+'/'+pdf.numPages);
   var pg=await pdf.getPage(i),v1=pg.getViewport({scale:1}),sc=Math.min(4,2400/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:Math.max(1,sc)});
   var c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);
   var cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);
   await pg.render({canvasContext:cx,viewport:vp}).promise;
   var u=await new Promise(function(r){c.toBlob(function(b){b.arrayBuffer().then(function(ab){r(new Uint8Array(ab));});},'image/jpeg',0.92);});
   files.push({name:outBase+'_'+String(i).padStart(pad,'0')+'.jpg',data:u});
   c.width=c.height=1;
  }
  done(outBase+'.zip','application/zip',zip(files));
 })().catch(fail);
};
// ---------------------------------------------------------------- PDF -> Word (matn)
window.tkPdf2Docx=function(name,outName,pw){
 (async function(){
  var pdf=await openPdf(name,pw),paras=[],total=0;
  for(var p=1;p<=pdf.numPages;p++){
   post('progress',p+'/'+pdf.numPages);
   var pg=await pdf.getPage(p),tc=await pg.getTextContent(),items=tc.items.filter(function(t){return t.str!==undefined;});
   var lines=[];
   items.forEach(function(t){
    if(!t.str&&!t.hasEOL)return;
    var x=t.transform[4],y=t.transform[5],h=Math.abs(t.height)||Math.abs(t.transform[3])||10,L=null;
    for(var i=lines.length-1;i>=0&&i>=lines.length-6;i--){if(Math.abs(lines[i].y-y)<h*0.5){L=lines[i];break;}}
    if(!L){L={y:y,h:h,it:[]};lines.push(L);}
    L.it.push({x:x,w:t.width,s:t.str,h:h});
   });
   lines.sort(function(a,b){return b.y-a.y;});
   var built=lines.map(function(L){
    L.it.sort(function(a,b){return a.x-b.x;});var s='',px=null;
    L.it.forEach(function(t){if(px!==null&&t.x-px>t.h*0.18&&!/\s$/.test(s)&&!/^\s/.test(t.s))s+=' ';s+=t.s;px=t.x+t.w;});
    var x0=L.it.length?L.it[0].x:0,x1=L.it.length?L.it[L.it.length-1].x+L.it[L.it.length-1].w:0;
    return {y:L.y,h:L.h,s:s.replace(/\s+$/,''),x0:x0,x1:x1};
   }).filter(function(l){return l.s.trim();});
   if(!built.length)continue;total+=built.length;
   var maxX=Math.max.apply(null,built.map(function(l){return l.x1;})),minX=Math.min.apply(null,built.map(function(l){return l.x0;}));
   var cur=null,prev=null;
   built.forEach(function(l){
    var join=prev&&(prev.y-l.y)<prev.h*1.7&&(prev.x1-minX)>(maxX-minX)*0.82&&Math.abs(l.x0-prev.x0)<prev.h*3&&Math.abs(l.h-prev.h)<2;
    if(join&&cur){cur.s+=(/[-‐]$/.test(cur.s)?'':' ')+l.s;}
    else{cur={s:l.s,big:l.h>=14,page:p};paras.push(cur);}
    prev=l;
   });
   if(p<pdf.numPages)paras.push({br:true});
  }
  if(!total)throw new Error('Bu PDF\'da matn qatlami yo\'q (skaner qilingan bo\'lishi mumkin). "Rasmdan matn" funksiyasidan foydalaning.');
  var body='';
  paras.forEach(function(q){
   if(q.br){body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';return;}
   body+='<w:p><w:r><w:rPr>'+(q.big?'<w:b/><w:sz w:val="28"/>':'<w:sz w:val="22"/>')+'</w:rPr><w:t xml:space="preserve">'+esc(q.s)+'</w:t></w:r></w:p>';
  });
  var NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var files=[
   {name:'[Content_Types].xml',data:utf8(H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')},
   {name:'_rels/.rels',data:utf8(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')},
   {name:'word/document.xml',data:utf8(H+'<w:document '+NS+'><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>')}
  ];
  done(outName,'application/vnd.openxmlformats-officedocument.wordprocessingml.document',zip(files));
 })().catch(fail);
};
// ---------------------------------------------------------------- XLSX -> CSV
function colIdx(ref){var m=/^([A-Z]+)/.exec(ref)||[0,'A'],n=0;for(var i=0;i<m[1].length;i++)n=n*26+m[1].charCodeAt(i)-64;return n-1;}
function csvCell(v,d){v=String(v);return (v.indexOf(d)>=0||/["\r\n]/.test(v))?'"'+v.replace(/"/g,'""')+'"':v;}
window.tkXlsx2Csv=function(parts,outBase){
 try{
  var P=new DOMParser(),dom=function(s){return P.parseFromString(s,'application/xml');};
  var ss=[];
  if(parts['xl/sharedStrings.xml']){var sd=dom(parts['xl/sharedStrings.xml']);Array.prototype.forEach.call(sd.getElementsByTagName('si'),function(si){var t='';Array.prototype.forEach.call(si.getElementsByTagName('t'),function(x){if(!x.parentNode||x.parentNode.nodeName!=='rPh')t+=x.textContent;});ss.push(t);});}
  var wb=dom(parts['xl/workbook.xml']),rels=dom(parts['xl/_rels/workbook.xml.rels']),rmap={};
  Array.prototype.forEach.call(rels.getElementsByTagName('Relationship'),function(r){rmap[r.getAttribute('Id')]=r.getAttribute('Target');});
  var sheets=[];Array.prototype.forEach.call(wb.getElementsByTagName('sheet'),function(s){
   var rid=s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),t=rmap[rid]||'';
   t=t.replace(/^\//,'');if(t.indexOf('xl/')!==0)t='xl/'+t;sheets.push({name:s.getAttribute('name'),path:t});});
  var outs=[];
  sheets.forEach(function(sh){
   var x=parts[sh.path];if(!x)return;var sd2=dom(x),rows=[],maxc=0;
   Array.prototype.forEach.call(sd2.getElementsByTagName('row'),function(r){
    var ri=(parseInt(r.getAttribute('r'),10)||rows.length+1)-1;
    Array.prototype.forEach.call(r.getElementsByTagName('c'),function(c){
     var ci=colIdx(c.getAttribute('r')||''),t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0],val='';
     if(t==='s'&&v)val=ss[parseInt(v.textContent,10)]||'';
     else if(t==='inlineStr'){val=Array.prototype.map.call(c.getElementsByTagName('t'),function(q){return q.textContent;}).join('');}
     else if(t==='b'&&v)val=v.textContent==='1'?'TRUE':'FALSE';
     else if(v)val=v.textContent;
     if(val==='')return;
     while(rows.length<=ri)rows.push([]);var row=rows[ri];while(row.length<=ci)row.push('');row[ci]=val;if(ci+1>maxc)maxc=ci+1;
    });
   });
   var d=',',txt='﻿'+rows.map(function(r){var a=[];for(var i=0;i<Math.max(maxc,r.length);i++)a.push(csvCell(r[i]===undefined?'':r[i],d));return a.join(d);}).join('\r\n')+'\r\n';
   outs.push({name:sh.name,data:utf8(txt)});
  });
  if(!outs.length)throw new Error('Jadval topilmadi');
  if(outs.length===1)done(outBase+'.csv','text/csv',outs[0].data);
  else done(outBase+'.zip','application/zip',zip(outs.map(function(o){return {name:(o.name||'Varaq').replace(/[\\\/:*?"<>|]/g,'_')+'.csv',data:o.data};})));
 }catch(e){fail(e);}
};
// ---------------------------------------------------------------- CSV -> XLSX
function parseCsv(t){
 t=t.replace(/^﻿/,'');var first=t.split(/\r?\n/)[0]||'',d=',',best=0;
 [',',';','\t','|'].forEach(function(c){var n=first.split(c).length;if(n>best){best=n;d=c;}});
 var rows=[],row=[],cur='',q=false,i;
 for(i=0;i<t.length;i++){
  var ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}
  else if(ch==='"'&&cur==='')q=true;
  else if(ch===d){row.push(cur);cur='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(cur);cur='';rows.push(row);row=[];}
  else cur+=ch;
 }
 if(cur!==''||row.length){row.push(cur);rows.push(row);}
 return rows;
}
function colName(n){var s='';n++;while(n>0){var m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;}
window.tkCsv2Xlsx=function(name,outName){
 getBytes(name).then(function(b){
  var txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch(e){txt=new TextDecoder('windows-1251').decode(b);}
  var rows=parseCsv(txt),sst=[],sm={},sheet='';
  rows.forEach(function(r,ri){
   var cells='';
   r.forEach(function(v,ci){
    if(v==='')return;var ref=colName(ci)+(ri+1);
    if(/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v))cells+='<c r="'+ref+'"><v>'+v+'</v></c>';
    else{var k=sm[v];if(k===undefined){k=sst.length;sst.push(v);sm[v]=k;}cells+='<c r="'+ref+'" t="s"><v>'+k+'</v></c>';}
   });
   sheet+='<row r="'+(ri+1)+'">'+cells+'</row>';
  });
  var H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',M='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  var files=[
   {name:'[Content_Types].xml',data:utf8(H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>')},
   {name:'_rels/.rels',data:utf8(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
   {name:'xl/workbook.xml',data:utf8(H+'<workbook '+M+' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Varaq1" sheetId="1" r:id="rId1"/></sheets></workbook>')},
   {name:'xl/_rels/workbook.xml.rels',data:utf8(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>')},
   {name:'xl/worksheets/sheet1.xml',data:utf8(H+'<worksheet '+M+'><sheetData>'+sheet+'</sheetData></worksheet>')},
   {name:'xl/sharedStrings.xml',data:utf8(H+'<sst '+M+' count="'+sst.length+'" uniqueCount="'+sst.length+'">'+sst.map(function(s){return '<si><t xml:space="preserve">'+esc(s)+'</t></si>';}).join('')+'</sst>')}
  ];
  done(outName,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',zip(files));
 }).catch(fail);
};
post('ready','1');
})();
