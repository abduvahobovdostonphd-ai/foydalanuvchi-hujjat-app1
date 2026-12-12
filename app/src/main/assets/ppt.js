// Eski .ppt (PowerPoint 97-2003, ikkilik) -> sintetik pptx qismlari. window.PPTB64 -> window.XDATA
(function(){
'use strict';
if(!window.PPTB64)return;
function b64u8(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
function u16(b,o){return b[o]|(b[o+1]<<8);}
function i16(b,o){var v=u16(b,o);return v>32767?v-65536:v;}
function u32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
function i32(b,o){return b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24);}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');}
function hex2(n){n=Math.max(0,Math.min(255,n|0));return (n<16?'0':'')+n.toString(16).toUpperCase();}
var EMU=1587.5; // 1/576 dyuym
// ----------------------------------------------------------- CFB
function cfbStreams(b){
 if(!(b[0]===0xD0&&b[1]===0xCF&&b[2]===0x11&&b[3]===0xE0))throw new Error('Bu eski PowerPoint (OLE) fayli emas');
 var ss=1<<u16(b,0x1E),ms=1<<u16(b,0x20),nfat=u32(b,0x2C),dir0=u32(b,0x30),cut=u32(b,0x38),mf0=u32(b,0x3C),dif0=u32(b,0x44),ndif=u32(b,0x48);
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
 var res={};
 ents.forEach(function(e){if(e.type===2)res[e.name]=getStream(e);});
 return res;
}
// ----------------------------------------------------------- yozuvlar
function rec(b,o,end){
 if(o+8>end)return null;
 var vi=u16(b,o),len=u32(b,o+4);
 var r={ver:vi&15,inst:vi>>4,type:u16(b,o+2),len:len,o:o+8,end:Math.min(end,o+8+len),b:b};
 return r;
}
function kids(r){
 var out=[],o=r.o;
 while(o+8<=r.end){var c=rec(r.b,o,r.end);if(!c)break;out.push(c);o=c.o+c.len;if(c.len>r.end)break;}
 return out;
}
function find(r,type,inst){var k=kids(r);for(var i=0;i<k.length;i++)if(k[i].type===type&&(inst===undefined||k[i].inst===inst))return k[i];return null;}
function all(r,type){return kids(r).filter(function(c){return c.type===type;});}
function data(r){return r.b.subarray(r.o,r.end);}
// ----------------------------------------------------------- hujjat tuzilmasi
function load(file){
 var st=cfbStreams(file),pd=st['PowerPoint Document'],cu=st['Current User'];
 if(!pd)throw new Error('PowerPoint Document oqimi topilmadi');
 if(cu&&cu.length>=20&&u32(cu,12)===0xF3D1C4DF)throw new Error('Fayl parol bilan shifrlangan');
 var persist={},edit=cu&&cu.length>=20?u32(cu,16):0,docId=0,guard=0;
 while(edit&&edit+8<pd.length&&guard++<500){
  var ue=rec(pd,edit,pd.length);if(!ue||ue.type!==0x0FF5)break;
  var offPrev=u32(pd,ue.o+8),offDir=u32(pd,ue.o+12),dId=u32(pd,ue.o+16);
  if(!docId)docId=dId;
  var pr=rec(pd,offDir,pd.length);
  if(pr&&pr.type===0x1772){
   var p=pr.o;
   while(p+4<=pr.end){var h=u32(pd,p);p+=4;var id=h&0xFFFFF,cnt=h>>>20;for(var k=0;k<cnt&&p+4<=pr.end;k++){if(persist[id+k]===undefined)persist[id+k]=u32(pd,p);p+=4;}}
  }
  edit=offPrev;
 }
 if(!docId)docId=1;
 return {pd:pd,pic:st['Pictures']||null,persist:persist,docId:docId};
}
function recAtPersist(F,id){var o=F.persist[id];if(o===undefined)return null;return rec(F.pd,o,F.pd.length);}
// ----------------------------------------------------------- Escher
function parseOpt(r){
 var props={},n=r.inst,o=r.o,cplx=[];
 for(var i=0;i<n&&o+6<=r.end;i++,o+=6){
  var id=u16(r.b,o),v=i32(r.b,o+2),pid=id&0x3FFF,complex=!!(id&0x8000);
  props[pid]={v:v,bid:!!(id&0x4000),cx:complex};
  if(complex)cplx.push(pid);
 }
 var dp=r.o+n*6;
 cplx.forEach(function(pid){var l=props[pid].v;props[pid].data=r.b.subarray(dp,Math.min(r.end,dp+l));dp+=l;});
 return props;
}
function colorOf(v,scheme,deflt){
 var r=v&255,g=(v>>8)&255,b=(v>>16)&255,fl=(v>>>24)&255;
 if(fl&0x08){var c=scheme&&scheme[r];return c?c:(deflt||'000000');}
 if(fl&0x10){return r===0?'FFFFFF':'000000';}
 return hex2(r)+hex2(g)+hex2(b);
}
function schemeOf(r){ // ColorSchemeAtom
 var ca=null;kids(r).forEach(function(c){if(c.type===0x07F0&&!ca)ca=c;});
 if(!ca)return null;
 var out=[];for(var i=0;i<8;i++){var v=u32(ca.b,ca.o+i*4);out.push(hex2(v&255)+hex2((v>>8)&255)+hex2((v>>16)&255));}
 return out;
}
var GEOM={1:'rect',2:'roundRect',3:'ellipse',4:'diamond',5:'triangle',6:'rtTriangle',7:'parallelogram',8:'trapezoid',9:'hexagon',10:'octagon',11:'plus',12:'star5',13:'rightArrow',14:'rightArrow',15:'homePlate',16:'cube',17:'wedgeRoundRectCallout',19:'arc',20:'line',21:'plaque',22:'can',23:'donut',32:'line',33:'line',34:'line',35:'line',36:'line',55:'chevron',56:'pentagon',75:'rect',202:'rect'};
// ----------------------------------------------------------- matn
function readTexts(r,fonts){ // SlideListWithText bo'lagi yoki ClientTextbox: [{type,text,style}]
 var out=[],cur=null;
 kids(r).forEach(function(c){
  if(c.type===0x0F9F){cur={ttype:u32(c.b,c.o),text:'',style:null};out.push(cur);}
  else if(c.type===0x0FA0&&cur){var s='';for(var i=c.o;i+1<c.end;i+=2)s+=String.fromCharCode(u16(c.b,i));cur.text=s;}
  else if(c.type===0x0FA8&&cur){var s2='';for(var j=c.o;j<c.end;j++)s2+=String.fromCharCode(c.b[j]);cur.text=s2;}
  else if(c.type===0x0FA1&&cur){cur.style=c;}
 });
 return out;
}
function parseStyle(sr,len){
 var pr=[],cr=[],b=sr.b,o=sr.o,end=sr.end,cov=0;
 while(cov<len+1&&o+6<=end){
  var cnt=u32(b,o);o+=4;var lvl=u16(b,o);o+=2;var m=u32(b,o);o+=4;var P={n:cnt,lvl:lvl};
  if(m&0x0F){P.bf=u16(b,o);o+=2;}
  if(m&0x80){P.bc=u16(b,o);o+=2;}
  if(m&0x10){P.bfont=u16(b,o);o+=2;}
  if(m&0x40){P.bsz=i16(b,o);o+=2;}
  if(m&0x20){P.bcol=u32(b,o);o+=4;}
  if(m&0x800){P.al=u16(b,o);o+=2;}
  if(m&0x1000){P.ls=i16(b,o);o+=2;}
  if(m&0x2000){P.sb=i16(b,o);o+=2;}
  if(m&0x4000){P.sa=i16(b,o);o+=2;}
  if(m&0x100){P.ml=u16(b,o);o+=2;}
  if(m&0x400){P.ind=u16(b,o);o+=2;}
  if(m&0x200){o+=2;}
  if(m&0x100000){var tc=u16(b,o);o+=2+tc*4;}
  if(m&0x10000){o+=2;}
  if(m&0xE0000){o+=2;}
  if(m&0x200000){o+=2;}
  pr.push(P);cov+=cnt;
 }
 cov=0;
 while(cov<len+1&&o+8<=end){
  var cnt2=u32(b,o);o+=4;var m2=u32(b,o);o+=4;var C={n:cnt2};
  if(m2&0xFFFF){C.fs=u16(b,o);o+=2;}
  if(m2&0x10000){C.font=u16(b,o);o+=2;}
  if(m2&0x200000){o+=2;}
  if(m2&0x400000){o+=2;}
  if(m2&0x800000){o+=2;}
  if(m2&0x20000){C.sz=u16(b,o);o+=2;}
  if(m2&0x40000){C.col=u32(b,o);o+=4;}
  if(m2&0x80000){C.pos=i16(b,o);o+=2;}
  cr.push(C);cov+=cnt2;
 }
 return {pr:pr,cr:cr};
}
function textBody(t,ctx,opt){
 var text=t.text.replace(/\u000B/g,'\n'),paras=text.split('\r'),st=t.style?parseStyle(t.style,t.text.length):{pr:[],cr:[]};
 var scheme=ctx.scheme,defCol=(t.ttype===0||t.ttype===6)?(scheme&&scheme[3])||'000000':(scheme&&scheme[1])||'000000';
 var defSz=(t.ttype===0||t.ttype===6)?44:(t.ttype===1||t.ttype===5||t.ttype===7)?32:18;
 if(opt&&opt.defSz)defSz=opt.defSz;
 var pos=0,pi=0,pcover=0,ccover=0,pri=0,cri=0,out='';
 // simvol bo'yicha uslublarni topish
 function pAt(p){var c=0;for(var i=0;i<st.pr.length;i++){if(p<c+st.pr[i].n)return st.pr[i];c+=st.pr[i].n;}return null;}
 function cAt(p){var c=0;for(var i=0;i<st.cr.length;i++){if(p<c+st.cr[i].n)return {C:st.cr[i],end:c+st.cr[i].n};c+=st.cr[i].n;}return null;}
 var isBody=(t.ttype===1||t.ttype===5||t.ttype===7);
 paras.forEach(function(ptxt,idx){
  var P=pAt(pos)||{},ppr='';
  var algn=P.al===1?'ctr':P.al===2?'r':P.al===3?'just':'l';
  var attrs=' algn="'+algn+'"';
  if(P.lvl)attrs+=' lvl="'+Math.min(8,P.lvl)+'"';
  if(P.ml!==undefined)attrs+=' marL="'+Math.round(P.ml*EMU)+'"';
  if(P.ind!==undefined&&P.ml!==undefined)attrs+=' indent="'+Math.round((P.ind-P.ml)*EMU)+'"';
  var inner='';
  if(P.ls!==undefined&&P.ls>0)inner+='<a:lnSpc><a:spcPct val="'+(P.ls*1000)+'"/></a:lnSpc>';
  if(P.sb!==undefined)inner+='<a:spcBef>'+(P.sb>=0?'<a:spcPct val="'+(P.sb*1000)+'"/>':'<a:spcPts val="'+(-P.sb*100)+'"/>')+'</a:spcBef>';
  if(P.sa!==undefined)inner+='<a:spcAft>'+(P.sa>=0?'<a:spcPct val="'+(P.sa*1000)+'"/>':'<a:spcPts val="'+(-P.sa*100)+'"/>')+'</a:spcAft>';
  var hasBul=P.bf!==undefined?!!(P.bf&1):isBody;
  if(hasBul){
   if(P.bcol!==undefined)inner+='<a:buClr><a:srgbClr val="'+colorOf(P.bcol,scheme)+'"/></a:buClr>';
   inner+='<a:buFont typeface="Arial"/><a:buChar char="'+esc(P.bc?String.fromCharCode(P.bc):'•')+'"/>';
   if(P.ml===undefined)attrs+=' marL="342900" indent="-342900"';
  }else inner+='<a:buNone/>';
  out+='<a:p><a:pPr'+attrs+'>'+inner+'</a:pPr>';
  // yugurishlar
  var p0=pos,pend=pos+ptxt.length,p=p0;
  if(!ptxt.length){out+='<a:endParaRPr lang="en-US" sz="'+defSz*100+'"/>';}
  while(p<pend){
   var ca=cAt(p),C=ca?ca.C:{},runEnd=Math.min(pend,ca?ca.end:pend);
   var seg=text.substr(0,0);
   var raw=t.text.replace(/\u000B/g,'\n').substring(p,runEnd);
   var fs=C.fs||0,sz=C.sz||defSz,col=C.col!==undefined?(((C.col>>>24)===0xFE)?hex2(C.col&255)+hex2((C.col>>8)&255)+hex2((C.col>>16)&255):(scheme&&scheme[C.col&255])||defCol):defCol;
   var font=C.font!==undefined&&ctx.fonts[C.font]?ctx.fonts[C.font]:null;
   var rp='<a:rPr lang="en-US" sz="'+Math.round(sz*100)+'"'+((fs&1)?' b="1"':'')+((fs&2)?' i="1"':'')+((fs&4)?' u="sng"':'')+(C.pos?' baseline="'+(C.pos*1000)+'"':'')+'><a:solidFill><a:srgbClr val="'+col+'"/></a:solidFill>'+(font?'<a:latin typeface="'+esc(font)+'"/><a:cs typeface="'+esc(font)+'"/>':'')+'</a:rPr>';
   var lines=raw.split('\n');
   lines.forEach(function(ln,li){
    if(li>0)out+='<a:br>'+rp+'</a:br>';
    if(ln!=='')out+='<a:r>'+rp+'<a:t>'+esc(ln)+'</a:t></a:r>';
   });
   p=runEnd;
  }
  out+='</a:p>';
  pos=pend+1;
 });
 return out;
}
// ----------------------------------------------------------- shakllar
function anchorOf(sp){
 var ca=null,cha=null;
 kids(sp).forEach(function(c){if(c.type===0xF010)ca=c;else if(c.type===0xF00F)cha=c;});
 if(ca){
  if(ca.len>=16)return {x:i32(ca.b,ca.o+4)*EMU,y:i32(ca.b,ca.o)*EMU,r:i32(ca.b,ca.o+8)*EMU,b:i32(ca.b,ca.o+12)*EMU};
  if(ca.len>=8)return {x:i16(ca.b,ca.o+2)*EMU,y:i16(ca.b,ca.o)*EMU,r:i16(ca.b,ca.o+4)*EMU,b:i16(ca.b,ca.o+6)*EMU};
 }
 if(cha&&cha.len>=16)return {x:i32(cha.b,cha.o)*EMU,y:i32(cha.b,cha.o+4)*EMU,r:i32(cha.b,cha.o+8)*EMU,b:i32(cha.b,cha.o+12)*EMU,child:true};
 return null;
}

function custGeom(props){
 var V=props[0x0145],S=props[0x0146];
 if(!V||!V.data||!S||!S.data)return null;
 var vd=V.data,n=u16(vd,0),es=u16(vd,4),pts=[],i;
 var sz=(es===8)?8:4;
 for(i=0;i<n&&6+(i+1)*sz<=vd.length;i++){var o=6+i*sz;pts.push(sz===8?[i32(vd,o),i32(vd,o+4)]:[i16(vd,o),i16(vd,o+2)]);}
 var sd=S.data,sn=u16(sd,0),segs=[];
 for(i=0;i<sn&&6+(i+1)*2<=sd.length;i++)segs.push(u16(sd,6+i*2));
 var gl=props[0x0140]?props[0x0140].v:0,gt=props[0x0141]?props[0x0141].v:0,gr=props[0x0142]?props[0x0142].v:21600,gb=props[0x0143]?props[0x0143].v:21600;
 var bad=pts.some(function(q){return q[0]>=0x7FFFFF00||q[0]<=-0x7FFFFF00||q[1]>=0x7FFFFF00||q[1]<=-0x7FFFFF00;});
 var W=Math.max(1,gr-gl),Hh=Math.max(1,gb-gt),p=0,out='';
 function pt(q){return '<a:pt x="'+Math.round(q[0]-gl)+'" y="'+Math.round(q[1]-gt)+'"/>';}
 var open=false;
 for(i=0;i<segs.length;i++){
  var t=segs[i]>>13,c=segs[i]&255;
  if(t===2){if(p<pts.length)out+='<a:moveTo>'+pt(pts[p++])+'</a:moveTo>';}
  else if(t===0){for(var k=0;k<c&&p<pts.length;k++)out+='<a:lnTo>'+pt(pts[p++])+'</a:lnTo>';}
  else if(t===1){for(var k2=0;k2<c&&p+2<pts.length;k2++){out+='<a:cubicBezTo>'+pt(pts[p])+pt(pts[p+1])+pt(pts[p+2])+'</a:cubicBezTo>';p+=3;}}
  else if(t===3)out+='<a:close/>';
  else if(t===4){}
  else if(t===5){var code=(segs[i]>>8)&31; // qochish: yoy yo'q, 0x0A/0x0B faqat belgilar
   var need={0:0,1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0,10:0,11:0,12:0,13:0,14:0,15:0,16:0,17:0}[code]||0;if(code>=0x0A&&code<=0x0B)need=0;}
 }
 if(!out||bad)return null;
 return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="'+W+'" h="'+Hh+'">'+out+'</a:path></a:pathLst></a:custGeom>';
}
function shapeXml(sp,ctx,id,inGroup){
 var sr=find(sp,0xF00A);if(!sr)return '';
 var stype=sr.inst;if(window.__dbgX)window.__dbgX.push(stype);var flags=u32(sr.b,sr.o+4);
 if(flags&0x8)return '';
 var opt=find(sp,0xF00B),props=opt?parseOpt(opt):{};
 var an=anchorOf(sp);
 var scheme=ctx.scheme;
 // matn
 var ctb=find(sp,0xF00D),cd=find(sp,0xF011),texts=null,txt=null,ph=null;
 if(ctb){var tl=readTexts(ctb);if(tl.length)txt=tl[0];}
 if(cd){
  var oe=find(cd,0x0BC3);if(oe)ph={id:oe.b[oe.o+4]};
  var otr=find(cd,0x0F9E);
  if(otr){var idx=u32(otr.b,otr.o);if(ctx.texts&&ctx.texts[idx])txt=ctx.texts[idx];}
 }
 var isPic=props[0x0104]!==undefined&&props[0x0104].v>0&&stype!==202&&!txt;
 if(!an){return '';}
 var x=Math.round(an.x),y=Math.round(an.y),w=Math.max(0,Math.round(an.r-an.x)),h=Math.max(0,Math.round(an.b-an.y));
 var rot=props[0x0004]?props[0x0004].v/65536:0,xfa='';
 if(rot)xfa+=' rot="'+Math.round(((rot%360)+360)%360*60000)+'"';
 if(flags&0x40)xfa+=' flipH="1"';if(flags&0x80)xfa+=' flipV="1"';
 var xfrm='<a:xfrm'+xfa+'><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm>';
 if(isPic){
  var rid=ctx.pic(props[0x0104].v);
  if(rid)return '<p:pic><p:nvPicPr><p:cNvPr id="'+id+'" name="Picture '+id+'"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+xfrm+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
 }
 var prst=GEOM[stype]||'rect',cg=(stype===4095||stype===0)?custGeom(props):null;
 // to'ldirish
 var fillOn=true;
 if(props[0x01BF]&&(props[0x01BF].v&0x100000))fillOn=!!(props[0x01BF].v&0x10);
 else fillOn=stype!==202&&stype!==20&&!(ctb&&!props[0x0181]&&!props[0x0180]);
 if(props[0x0180]&&props[0x0180].v===0&&!props[0x0181])fillOn=fillOn&&true;
 var fill='<a:noFill/>';
 if(fillOn&&props[0x0181]){
  var fc=colorOf(props[0x0181].v,scheme,'FFFFFF'),op=props[0x0182]?props[0x0182].v/65536:1;
  fill='<a:solidFill><a:srgbClr val="'+fc+'">'+(op<1?'<a:alpha val="'+Math.round(op*100000)+'"/>':'')+'</a:srgbClr></a:solidFill>';
 }else if(fillOn&&stype!==202&&stype!==20&&!ph&&!txt){
  fill='<a:solidFill><a:srgbClr val="'+((scheme&&scheme[4])||'9999FF')+'"/></a:solidFill>';
 }
 var lineOn=true;
 if(props[0x01FF]&&(props[0x01FF].v&0x80000))lineOn=!!(props[0x01FF].v&0x08);
 else lineOn=!!props[0x01CB]||!!props[0x01C0]||stype===20||stype===32;
 if(!props[0x01FF]&&!props[0x01C0]&&!props[0x01CB]&&stype!==20&&stype!==32)lineOn=!ph&&!txt?true:false;
 var ln='<a:ln><a:noFill/></a:ln>';
 if(lineOn){
  var lc=props[0x01C0]?colorOf(props[0x01C0].v,scheme,'000000'):((scheme&&scheme[1])||'000000'),lw=props[0x01CB]?props[0x01CB].v:9525;
  var dash=props[0x01CD]?props[0x01CD].v:0,ds={1:'solid',2:'sysDash',3:'sysDot',4:'sysDashDot',5:'sysDashDotDot',6:'dot',7:'dash',8:'lgDash',9:'dashDot',10:'lgDashDot',11:'lgDashDotDot'}[dash];
  ln='<a:ln w="'+Math.max(0,lw)+'"><a:solidFill><a:srgbClr val="'+lc+'"/></a:solidFill>'+(ds&&ds!=='solid'?'<a:prstDash val="'+ds+'"/>':'')+'</a:ln>';
 }
 var tb='';
 if(txt){
  var li=props[0x0081]?props[0x0081].v:91440,ti=props[0x0082]?props[0x0082].v:45720,ri=props[0x0083]?props[0x0083].v:91440,bi=props[0x0084]?props[0x0084].v:45720;
  var an2=props[0x0087]?props[0x0087].v:0,anc=(an2===1||an2===4||an2===7)?'ctr':(an2===2||an2===5||an2===8)?'b':'t';
  var wrap=props[0x0085]&&props[0x0085].v===2?'none':'square';
  var isTitle=txt.ttype===0||txt.ttype===6;
  if(isTitle&&!props[0x0087])anc='ctr';
  tb='<p:txBody><a:bodyPr wrap="'+wrap+'" lIns="'+li+'" tIns="'+ti+'" rIns="'+ri+'" bIns="'+bi+'" anchor="'+anc+'" rtlCol="0"><a:normAutofit/></a:bodyPr><a:lstStyle/>'+textBody(txt,ctx)+'</p:txBody>';
 }
 var isLine=prst==='line';
 return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Shape '+id+'"/><p:cNvSpPr'+(stype===202?' txBox="1"':'')+'/><p:nvPr/></p:nvSpPr><p:spPr>'+xfrm+''+(cg||'<a:prstGeom prst="'+prst+'"><a:avLst/></a:prstGeom>')+(isLine?'<a:noFill/>':fill)+ln+'</p:spPr>'+tb+'</p:sp>';
}
function groupXml(spgr,ctx,idc,isRoot){
 var out='',k=kids(spgr),first=true;
 k.forEach(function(c){
  if(c.type===0xF004){ // SpContainer
   var sr=find(c,0xF00A);
   if(!sr)return;
   var flags=u32(sr.b,sr.o+4);
   if(flags&0x4)return; // patriarch
   if(flags&0x400)return; // fon
   if(flags&0x1){ // guruh ichidagi bo'sh
    return;
   }
   out+=shapeXml(c,ctx,idc.n++,!isRoot);
  }else if(c.type===0xF003){
   // ichki guruh: birinchi SpContainer guruh ma'lumoti
   var kk=kids(c),head=kk[0];
   if(!head||head.type!==0xF004)return;
   var spgrRec=find(head,0xF009),an=anchorOf(head);
   if(!spgrRec||!an)return;
   var cl=i32(spgrRec.b,spgrRec.o),ct=i32(spgrRec.b,spgrRec.o+4),cr=i32(spgrRec.b,spgrRec.o+8),cb=i32(spgrRec.b,spgrRec.o+12);
   var x=Math.round(an.x),y=Math.round(an.y),w=Math.round(an.r-an.x),h=Math.round(an.b-an.y);
   // bolalar koordinatalari: ClientAnchor bo'lsa master birliklarda (EMUga o'tkazish kerak)
   var sc=an.child?1:1;
   var inner=groupXml({b:c.b,o:head.end,end:c.end,type:0xF003,len:c.end-head.end},ctx,idc,false);
   var chx=cl*(ctx.childScale),chy=ct*(ctx.childScale),chw=(cr-cl)*(ctx.childScale),chh=(cb-ct)*(ctx.childScale);
   out+='<p:grpSp><p:nvGrpSpPr><p:cNvPr id="'+(idc.n++)+'" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/><a:chOff x="'+Math.round(chx)+'" y="'+Math.round(chy)+'"/><a:chExt cx="'+Math.round(chw)+'" cy="'+Math.round(chh)+'"/></a:xfrm></p:grpSpPr>'+inner+'</p:grpSp>';
  }
 });
 return out;
}
function backgroundOf(dg,scheme){
 var res=null;
 var spgr=find(dg,0xF003);if(!spgr)return null;
 kids(spgr).forEach(function(c){
  if(c.type!==0xF004)return;
  var sr=find(c,0xF00A);if(!sr)return;
  var flags=u32(sr.b,sr.o+4);
  if(flags&0x400){var opt=find(c,0xF00B);if(opt){var p=parseOpt(opt);if(p[0x0181])res=colorOf(p[0x0181].v,scheme,'FFFFFF');}}
 });
 return res;
}
// ----------------------------------------------------------- rasmlar
function blipsOf(F,docRec){
 var list=[],dg=find(docRec,0x040B);
 if(!dg)return list;
 var dgg=find(dg,0xF000);if(!dgg)return list;
 var bs=find(dgg,0xF001);if(!bs)return list;
 kids(bs).forEach(function(bse){
  if(bse.type!==0xF007){list.push(null);return;}
  var off=u32(bse.b,bse.o+28),btype=bse.b[bse.o];
  var item=null;
  if(F.pic&&off+8<=F.pic.length){
   var br=rec(F.pic,off,F.pic.length);
   if(br){
    var t=br.type,ins=br.inst,p=br.o;
    if(t===0xF01D||t===0xF02A){p+=16+((ins===0x46B||ins===0x6E3)?16:0)+1;item={ext:'jpg',mime:'image/jpeg',d:F.pic.subarray(p,br.end)};}
    else if(t===0xF01E){p+=16+(ins===0x6E1?16:0)+1;item={ext:'png',mime:'image/png',d:F.pic.subarray(p,br.end)};}
    else if(t===0xF01F){p+=16+(ins===0x7A9?16:0)+1;var dib=F.pic.subarray(p,br.end),hs=u32(dib,0),bits=u16(dib,14),clr=u32(dib,32),pal=(clr||(bits<=8?(1<<bits):0))*4,fh=new Uint8Array(14);
     fh[0]=0x42;fh[1]=0x4D;var tot=14+dib.length,off2=14+hs+pal;fh[2]=tot&255;fh[3]=(tot>>8)&255;fh[4]=(tot>>16)&255;fh[5]=(tot>>24)&255;fh[10]=off2&255;fh[11]=(off2>>8)&255;fh[12]=(off2>>16)&255;fh[13]=(off2>>24)&255;
     var bmp=new Uint8Array(tot);bmp.set(fh,0);bmp.set(dib,14);item={ext:'bmp',mime:'image/bmp',d:bmp};}
   }
  }
  list.push(item);
 });
 return list;
}
function u8b64(u){var s='',CH=0x8000;for(var i=0;i<u.length;i+=CH)s+=String.fromCharCode.apply(null,u.subarray(i,i+CH));return btoa(s);}
// ----------------------------------------------------------- konvertor
function convert(file){
 var F=load(file),doc=recAtPersist(F,F.docId);
 if(!doc||doc.type!==0x03E8)throw new Error('Hujjat yozuvi topilmadi');
 var da=find(doc,0x03E9),SW=da?i32(da.b,da.o)*EMU:9144000,SH=da?i32(da.b,da.o+4)*EMU:6858000;
 SW=Math.round(SW);SH=Math.round(SH);
 // shriftlar
 var fonts=[],env=find(doc,0x03F2),fc=env?find(env,0x07D5):null;
 if(fc)all(fc,0x0FB7).forEach(function(f){var s='';for(var i=0;i<32;i++){var ch=u16(f.b,f.o+i*2);if(!ch)break;s+=String.fromCharCode(ch);}fonts.push(s);});
 var blips=blipsOf(F,doc);
 // ro'yxatlar
 var slwts=all(doc,0x0FF0),slides=[],masters=[];
 slwts.forEach(function(l){
  var cur=null;
  kids(l).forEach(function(c){
   if(c.type===0x03F3){cur={pid:u32(c.b,c.o),sid:u32(c.b,c.o+12),items:[]};(l.inst===1?masters:l.inst===0?slides:[]).push(cur);}
   else if(cur&&l.inst===0)cur.items.push(c);
  });
 });
 if(!slides.length)throw new Error('Slaydlar topilmadi');
 var parts={},media={},NM={},mediaN=0;
 var CT='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="bmp" ContentType="image/bmp"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.theme+xml"/>';
 var NSD='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
 var H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
 var emptyTree='<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';
 var sldIds='',presRels='<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>';
 // master: birinchi master shakllari (placeholder bo'lmaganlar) fon sifatida
 var masterBg=null,masterShapes='',mScheme=null;
 var m0=masters.length?recAtPersist(F,masters[0].pid):null;
 if(m0&&m0.type===0x03F8){
  mScheme=schemeOf(m0);
  var mdg=find(find(m0,0x040C)||m0,0xF002);
  if(mdg){masterBg=backgroundOf(mdg,mScheme);}
 }
 var childScale=EMU; // guruh bolalari koordinatasi master birligida deb olinadi
 var slideCount=0;
 slides.forEach(function(S,si){
  var sr=recAtPersist(F,S.pid);if(!sr||sr.type!==0x03EE)return;
  slideCount++;
  var scheme=schemeOf(sr)||mScheme;
  var texts=[],cur=null;
  S.items.forEach(function(c){
   if(c.type===0x0F9F){cur={ttype:u32(c.b,c.o),text:'',style:null};texts.push(cur);}
   else if(c.type===0x0FA0&&cur){var s='';for(var i=c.o;i+1<c.end;i+=2)s+=String.fromCharCode(u16(c.b,i));cur.text=s;}
   else if(c.type===0x0FA8&&cur){var s2='';for(var j=c.o;j<c.end;j++)s2+=String.fromCharCode(c.b[j]);cur.text=s2;}
   else if(c.type===0x0FA1&&cur){cur.style=c;}
  });
  var rels='<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>',rn=1,usedPics={};
  var ctx={scheme:scheme,fonts:fonts,texts:texts,childScale:childScale,pic:function(idx){
   var it=blips[idx-1];if(!it)return null;
   if(usedPics[idx])return usedPics[idx];
   var path='ppt/media/image'+(++mediaN)+'.'+it.ext;
   NM[path]=u8b64(it.d);media[path]='data:'+it.mime+';base64,'+NM[path];
   var rid='rId'+(++rn);rels+='<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image'+mediaN+'.'+it.ext+'"/>';usedPics[idx]=rid;return rid;
  }};
  var dg=find(find(sr,0x040C)||sr,0xF002),shapes='',bg=null;
  if(dg){
   bg=backgroundOf(dg,scheme);
   var spgr=find(dg,0xF003);
   if(spgr){
    var idc={n:2};
    // ildiz: birinchi SpContainer - patriarx; qolganlari shakllar
    shapes=groupXml(spgr,ctx,idc,true);
   }
  }
  if(!bg)bg=masterBg;
  var bgx=bg?'<p:bg><p:bgPr><a:solidFill><a:srgbClr val="'+bg+'"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>':'';
  parts['ppt/slides/slide'+slideCount+'.xml']=H+'<p:sld '+NSD+'><p:cSld>'+bgx+'<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'+shapes+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
  parts['ppt/slides/_rels/slide'+slideCount+'.xml.rels']=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels+'</Relationships>';
  CT=CT.replace('</Types>','')+'<Override PartName="/ppt/slides/slide'+slideCount+'.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>';
  sldIds+='<p:sldId id="'+(255+slideCount)+'" r:id="rId'+(slideCount+10)+'"/>';
  presRels+='<Relationship Id="rId'+(slideCount+10)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide'+slideCount+'.xml"/>';
 });
 if(!slideCount)throw new Error('Slaydlarni o\'qib bo\'lmadi');
 CT+='</Types>';
 parts['[Content_Types].xml']=H+CT.replace(/^<\?xml[^>]*>\n?/,'');
 parts['_rels/.rels']=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>';
 parts['ppt/presentation.xml']=H+'<p:presentation '+NSD+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+sldIds+'</p:sldIdLst><p:sldSz cx="'+SW+'" cy="'+SH+'"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
 parts['ppt/_rels/presentation.xml.rels']=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+presRels+'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>';
 parts['ppt/slideMasters/slideMaster1.xml']=H+'<p:sldMaster '+NSD+'><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="'+(masterBg||'FFFFFF')+'"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'+emptyTree+'</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';
 parts['ppt/slideMasters/_rels/slideMaster1.xml.rels']=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>';
 parts['ppt/slideLayouts/slideLayout1.xml']=H+'<p:sldLayout '+NSD+' type="blank"><p:cSld name="Blank">'+emptyTree+'</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
 parts['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>';
 var sc=mScheme||['FFFFFF','000000','808080','000000','BBE0E3','333399','00CCCC','993366'];
 parts['ppt/theme/theme1.xml']=H+'<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PPT"><a:themeElements><a:clrScheme name="ppt"><a:dk1><a:srgbClr val="'+sc[1]+'"/></a:dk1><a:lt1><a:srgbClr val="'+sc[0]+'"/></a:lt1><a:dk2><a:srgbClr val="'+sc[3]+'"/></a:dk2><a:lt2><a:srgbClr val="'+sc[2]+'"/></a:lt2><a:accent1><a:srgbClr val="'+sc[5]+'"/></a:accent1><a:accent2><a:srgbClr val="'+sc[6]+'"/></a:accent2><a:accent3><a:srgbClr val="'+sc[7]+'"/></a:accent3><a:accent4><a:srgbClr val="'+sc[4]+'"/></a:accent4><a:accent5><a:srgbClr val="'+sc[5]+'"/></a:accent5><a:accent6><a:srgbClr val="'+sc[6]+'"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="ppt"><a:majorFont><a:latin typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="ppt"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
 return {parts:parts,media:media,NM:NM,fromPpt:true};
}
window.__dbgX=[];try{window.XDATA=convert(b64u8(window.PPTB64));}
catch(e){window.XDATA={parts:{},err:String(e&&e.message||e)};try{Android.post('error','Eski PPT: '+(e&&e.message||e));}catch(_){}}
})();
