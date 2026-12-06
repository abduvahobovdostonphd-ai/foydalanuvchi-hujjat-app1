(function(){
var doc=document.getElementById('doc');
var editing=false,timer=null,dirty=false;
function post(t,d){try{Android.post(t,d===undefined?'':String(d));}catch(e){}}
try{document.execCommand('styleWithCSS',false,true);document.execCommand('defaultParagraphSeparator',false,'p');}catch(e){}

function alpha(n,up){var s='';while(n>0){n--;s=String.fromCharCode(97+n%26)+s;n=Math.floor(n/26);}return up?s.toUpperCase():s;}
function roman(n,up){var m=[[1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']],s='';m.forEach(function(p){while(n>=p[0]){s+=p[1];n-=p[0];}});return up?s.toUpperCase():s;}
function fmtN(f,n){switch(f){case 'lowerLetter':return alpha(n,false);case 'upperLetter':return alpha(n,true);case 'lowerRoman':return roman(n,false);case 'upperRoman':return roman(n,true);case 'decimalZero':return n<10?'0'+n:''+n;default:return ''+n;}}
function bulletOf(t){if(t==='o')return '◦';if(t==='§'||t==='')return '▪';if(t==='')return '➤';return '•';}

function renumber(){
 var cnt={},ps=doc.querySelectorAll('p[data-numid]');
 for(var k=0;k<ps.length;k++){
  var p=ps[k],id=p.getAttribute('data-numid'),lv=parseInt(p.getAttribute('data-ilvl')||'0',10),def=window.NUM&&window.NUM[id];
  if(!def||!def[lv]){p.removeAttribute('data-marker');continue;}
  var c=cnt[id]||(cnt[id]=[]);
  c[lv]=(c[lv]===undefined)?def[lv].s:c[lv]+1;
  for(var j=lv+1;j<9;j++)c[j]=undefined;
  var L=def[lv],txt;
  if(L.f==='bullet'){txt=bulletOf(L.t);}
  else{txt=L.t.replace(/%(\d)/g,function(m,d){var i=parseInt(d,10)-1;if(!def[i])return '';var v=c[i]===undefined?def[i].s:c[i];return fmtN(def[i].f,v);});}
  p.setAttribute('data-marker',txt);
  p.style.setProperty('--hang',L.h+'px');
 }
}

function report(){
 clearTimeout(timer);
 timer=setTimeout(function(){
  var s={};
  ['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList','justifyLeft','justifyCenter','justifyRight','justifyFull'].forEach(function(c){try{s[c]=document.queryCommandState(c);}catch(e){}});
  var sel=window.getSelection(),n=sel&&sel.anchorNode;
  if(n&&n.nodeType===3)n=n.parentNode;
  if(n&&n.nodeType===1&&doc.contains(n)){var cs=getComputedStyle(n);s.size=Math.round(parseFloat(cs.fontSize)*0.75*2)/2;s.font=(cs.fontFamily||'').split(',')[0].replace(/['"]/g,'').trim();}
  post('state',JSON.stringify(s));
 },60);
}
document.addEventListener('selectionchange',report);
function changed(){renumber();schedPg();if(!dirty){dirty=true;post('dirty','1');}}
doc.addEventListener('input',changed);

// ---------------------------------------------------------------- sahifalash (A4 varaqlar)
var pgTimer=null,PG=window.PG;
function schedPg(){clearTimeout(pgTimer);pgTimer=setTimeout(paginate,350);}
function rmSpacers(){
 var old=doc.querySelectorAll('[data-pgsp]');
 for(var i=0;i<old.length;i++)old[i].parentNode.removeChild(old[i]);
 var pd=doc.querySelectorAll('[data-pgpad]');
 for(var j=0;j<pd.length;j++){pd[j].style.paddingTop=pd[j].getAttribute('data-pgpad');pd[j].removeAttribute('data-pgpad');}
}
function leaves(){
 var out=[];
 Array.prototype.slice.call(doc.children).forEach(function(b){
  var tg=b.tagName;
  if(tg==='TABLE'){
   var rows=Array.prototype.slice.call(b.rows),cover=[],i,cur=null;
   for(i=0;i<rows.length;i++)cover[i]=0;
   for(i=0;i<rows.length;i++)for(var c=0;c<rows[i].cells.length;c++){var rs=rows[i].cells[c].rowSpan||1;for(var q=1;q<rs&&i+q<rows.length;q++)cover[i+q]=1;}
   for(i=0;i<rows.length;i++){
    if(!cover[i]||!cur){cur={el:rows[i],last:rows[i],k:'grp',rows:[rows[i]]};out.push(cur);}
    else{cur.last=rows[i];cur.rows.push(rows[i]);}
   }
  }
  else if(tg==='UL'||tg==='OL'){Array.prototype.slice.call(b.children).forEach(function(li){if(li.tagName==='LI')out.push({el:li,last:li,k:'p'});});}
  else out.push({el:b,last:b,k:'p'});
 });
 return out;
}
function mkSpacer(kind,h,ref){
 var sp;
 if(kind==='row'){
  sp=document.createElement('tr');var td=document.createElement('td');
  var n=0;for(var i=0;i<ref.cells.length;i++)n+=ref.cells[i].colSpan||1;
  td.colSpan=Math.max(1,n);td.style.cssText='border:0;padding:0;background:transparent;height:'+h+'px';sp.appendChild(td);
 }else if(kind==='span'){
  sp=document.createElement('span');sp.style.cssText='display:block;height:'+h+'px;margin:0;padding:0;';
 }else{
  sp=document.createElement('div');sp.style.cssText='height:'+h+'px;margin:0;padding:0;';
 }
 sp.setAttribute('data-pgsp','1');sp.contentEditable='false';
 sp.style.userSelect='none';sp.style.webkitUserSelect='none';
 return sp;
}
function setH(sp,h){var t=sp.tagName==='TR'?sp.firstChild:sp;t.style.height=Math.max(0,h)+'px';}
function curH(sp){return parseFloat((sp.tagName==='TR'?sp.firstChild:sp).style.height)||0;}
// qator boshlanishini topadi: chegaradan oshgan birinchi qator
function findLineBreak(el,limit,d0){
 var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false),first=true,node;
 var rg=document.createRange();
 while((node=w.nextNode())){
  var par=node.parentNode;if(par.closest&&par.closest('[data-pgsp]'))continue;
  var len=node.nodeValue.length;if(!len)continue;
  var lastTop=null;
  for(var i=0;i<len;i++){
   rg.setStart(node,i);rg.setEnd(node,i+1);
   var rs=rg.getClientRects();if(!rs.length)continue;
   var r=rs[0];if(r.height<1)continue;
   var bt=r.bottom-d0;
   if(bt>limit+0.5){
    // shu qatorning boshiga qaytamiz
    var j=i,tp=r.top;
    while(j>0){
     rg.setStart(node,j-1);rg.setEnd(node,j);var q=rg.getClientRects();
     if(q.length&&q[0].height>=1&&Math.abs(q[0].top-tp)>2)break;j--;
    }
    if(j===0&&first)return null;
    return {node:node,off:j};
   }
  }
  first=false;
 }
 return null;
}
var slackUsed=null;
function paginate(){
 if(!PG)return;
 var mb=PG.mb||0;
 if(dirty&&slackUsed!==null){paginateWith(slackUsed);return;}
 var tries=PG.pages>0?[0,0.2,0.4,0.6,0.8]:[0.25],best=0,pg;
 for(var i=0;i<tries.length;i++){
  best=Math.round(mb*tries[i]);pg=paginateWith(best);
  if(!(PG.pages>0)||pg<=PG.pages)break;
 }
 if(PG.pages>0&&pg>PG.pages){best=Math.round(mb*0.2);paginateWith(best);}
 slackUsed=best;
}
function isEmptyEl(el){
 if(el.tagName==='TABLE')return false;
 if(el.querySelector&&el.querySelector('img,table,svg,canvas,br[data-pb],input'))return false;
 return (el.textContent||'').replace(/[\s\u00a0\u200b]/g,'')==='';
}
function paginateWith(slack){
 var gap=14,P=PG.h+gap,ch=PG.h-PG.mt-PG.mb+slack;
 rmSpacers();doc.normalize();doc.style.height='auto';
 doc.style.backgroundImage='linear-gradient(to bottom,#fff 0,#fff '+PG.h+'px,#d6d9de '+PG.h+'px,#d6d9de '+P+'px)';
 doc.style.backgroundSize='100% '+P+'px';doc.style.backgroundRepeat='repeat-y';doc.style.boxShadow='none';
 var d0=doc.getBoundingClientRect().top,forced=false;
 var L=leaves();
 var tailStart=L.length;
 while(tailStart>0&&L[tailStart-1].k==='p'&&isEmptyEl(L[tailStart-1].el))tailStart--;
 function rect(el,last){var r=el.getBoundingClientRect(),r2=last?last.getBoundingClientRect():r;return {t:r.top-d0,b:r2.bottom-d0,h:r2.bottom-r.top};}
 function pushBefore(el,k,want){
  var r=rect(el,null),sp=mkSpacer(k==='grp'?'row':'div',Math.max(0,want-r.t),el);
  el.parentNode.insertBefore(sp,el);
  var t2=rect(el,null).t;
  if(Math.abs(t2-want)>0.5)setH(sp,curH(sp)+(want-t2));
 }
 for(var n=0;n<L.length;n++){
  var el=L[n].el,k=L[n].k,lastEl=L[n].last;
  var r=rect(el,lastEl);
  if(r.h<0.5)continue;
  var page=Math.max(0,Math.floor((r.t+0.5)/P));
  var guard=0;
  while(guard++<60){
   r=rect(el,lastEl);
   var start=page*P+PG.mt,limit=page*P+PG.h-PG.mb+slack;
   if(n>=tailStart&&tailStart>0&&r.t<page*P+PG.h-2)break;
   if(forced){
    forced=false;
    if(r.t>start+2){pushBefore(el,k,(page+1)*P+PG.mt);page++;continue;}
   }
   if(r.t>=limit-1){pushBefore(el,k,(page+1)*P+PG.mt);page++;continue;}
   if(r.b<=limit+0.5)break;
   // chegaradan oshdi
   if(k==='p'){
    var lb=findLineBreak(el,limit,d0);
    if(lb){
     var tn=lb.node;if(lb.off>0&&lb.off<tn.nodeValue.length)tn.splitText(lb.off);
     var at=lb.off>0?tn.nextSibling:tn;
     var host=at.parentNode;
     var sp=mkSpacer('span',0,null);host.insertBefore(sp,at);
     var want=(page+1)*P+PG.mt;
     var lt=sp.getBoundingClientRect().bottom-d0;
     setH(sp,want-lt);
     var lt2=sp.getBoundingClientRect().bottom-d0;
     if(Math.abs(lt2-want)>0.5)setH(sp,curH(sp)+(want-lt2));
     page++;continue;
    }
   }
   if(r.h<=ch&&r.t>start+2){pushBefore(el,k,(page+1)*P+PG.mt);page++;continue;}
   if(k==='grp'){
    // juda baland guruh: chegarani kesib o'tgan qatorning ichki yuqori bo'shlig'ini oshiramiz
    var hit=null,rws=L[n].rows;
    for(var z=0;z<rws.length;z++){var rr=rect(rws[z],null);if(rr.b>limit+0.5){hit=rws[z];break;}}
    if(hit){
     var ht=rect(hit,null).t;
     if(ht>start+2){
      var want2=(page+1)*P+PG.mt,delta=want2-ht,cl=hit.cells;
      for(var y=0;y<cl.length;y++){
       var td=cl[y];if(!td.hasAttribute('data-pgpad'))td.setAttribute('data-pgpad',td.style.paddingTop||'');
       var cur0=parseFloat(getComputedStyle(td).paddingTop)||0;
       td.style.paddingTop=(cur0+delta)+'px';
      }
      page++;continue;
     }
    }
   }
   break;
  }
  forced=!!(el.querySelector&&el.querySelector('br[data-pb]'));
 }
 var lastB=0;for(var m=L.length-1;m>=0;m--){if(m>=tailStart&&tailStart>0)continue;var rb=rect(L[m].last,null);if(rb.h>=0.5){lastB=rb.b;break;}}
 var pagesN=Math.floor(Math.max(0,lastB-1)/P)+1;
 doc.style.minHeight='0';doc.style.height=Math.max(100,pagesN*P-gap-PG.mt-PG.mb)+'px';
 return pagesN;
}
window.paginate=paginate;
window.addEventListener('load',function(){paginate();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){paginate();});});
setTimeout(paginate,300);

window.setEdit=function(v){editing=!!v;doc.contentEditable=v?'true':'false';if(v)doc.focus();post('edit',v?'1':'0');};
function ensureEdit(){if(!editing)window.setEdit(true);else doc.focus();}
window.cmd=function(n,v){ensureEdit();try{document.execCommand(n,false,v===undefined?null:v);}catch(e){}changed();report();};
window.setSize=function(pt){
 ensureEdit();document.execCommand('fontSize',false,'7');
 var all=doc.querySelectorAll('span,font');
 for(var i=0;i<all.length;i++){var e=all[i];if(e.style&&(e.style.fontSize==='xxx-large'||e.style.fontSize==='-webkit-xxx-large')){e.style.fontSize=pt+'pt';}else if(e.tagName==='FONT'&&e.getAttribute('size')==='7'){e.removeAttribute('size');e.style.fontSize=pt+'pt';}}
 changed();report();
};
window.bumpSize=function(d){
 var sel=window.getSelection(),n=sel&&sel.anchorNode;if(n&&n.nodeType===3)n=n.parentNode;
 var cur=11;if(n&&n.nodeType===1){cur=Math.round(parseFloat(getComputedStyle(n).fontSize)*0.75);}
 window.setSize(Math.max(6,Math.min(96,cur+d)));
};
window.setFont=function(name){window.cmd('fontName',name);};
window.setBlock=function(tag){window.cmd('formatBlock','<'+tag+'>');};
window.insertTable=function(r,c){
 var h='<table style="border-collapse:collapse;width:100%"><tbody>';
 for(var i=0;i<r;i++){h+='<tr>';for(var j=0;j<c;j++)h+='<td style="border:1px solid #000;padding:2px 7px;vertical-align:top"><p style="margin:0"><br></p></td>';h+='</tr>';}
 h+='</tbody></table><p><br></p>';
 window.cmd('insertHTML',h);
};
window.insertImg=function(src,w,h){window.cmd('insertHTML','<img data-new="1" src="'+src+'" width="'+w+'" height="'+h+'">');};
window.pageBreak=function(){window.cmd('insertHTML','<br data-pb="1"><p><br></p>');};
window.link=function(url){window.cmd('createLink',url);};

function curCell(){var s=getSelection(),n=s&&s.anchorNode;while(n&&n!==doc){if(n.nodeType===1&&(n.tagName==='TD'||n.tagName==='TH'))return n;n=n.parentNode;}return null;}
function blankCell(src){var td=document.createElement('td');td.style.cssText=src?src.style.cssText:'border:1px solid #000;padding:2px 7px;vertical-align:top';td.innerHTML='<p style="margin:0"><br></p>';return td;}
window.tblOp=function(op){
 var c=curCell();if(!c){post('toast','Avval jadval katagiga bosing');return;}
 ensureEdit();
 var tr=c.parentNode,tb=tr.parentNode,tbl=c.closest('table'),ci=c.cellIndex;
 if(op==='rowBelow'||op==='rowAbove'){var nr=document.createElement('tr');for(var i=0;i<tr.cells.length;i++)nr.appendChild(blankCell(tr.cells[i]));tb.insertBefore(nr,op==='rowBelow'?tr.nextSibling:tr);}
 else if(op==='colRight'||op==='colLeft'){
  for(var r=0;r<tbl.rows.length;r++){var row=tbl.rows[r],ref=row.cells[Math.min(ci,row.cells.length-1)],td=blankCell(ref);row.insertBefore(td,op==='colRight'?(ref?ref.nextSibling:null):ref);}
  var cg=tbl.querySelector('colgroup');if(cg)cg.parentNode.removeChild(cg);tbl.style.tableLayout='auto';
 }
 else if(op==='delRow'){if(tbl.rows.length<=1)tbl.parentNode.removeChild(tbl);else tr.parentNode.removeChild(tr);}
 else if(op==='delCol'){for(var r2=0;r2<tbl.rows.length;r2++){if(tbl.rows[r2].cells[ci])tbl.rows[r2].deleteCell(ci);}var cg2=tbl.querySelector('colgroup');if(cg2)cg2.parentNode.removeChild(cg2);}
 else if(op==='delTable'){tbl.parentNode.removeChild(tbl);}
 changed();
};

window.findText=function(t,back){try{return window.find(t,false,!!back,true,false,false,false);}catch(e){return false;}};
window.replaceSel=function(t){var s=getSelection();if(s&&s.toString().length>0){window.cmd('insertText',t);return true;}return false;};
window.replaceAll=function(a,b){
 if(!a)return 0;ensureEdit();
 var re=new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),n=0,w=document.createTreeWalker(doc,NodeFilter.SHOW_TEXT,null,false),list=[];
 while(w.nextNode())list.push(w.currentNode);
 list.forEach(function(t){var v=t.nodeValue;var nv=v.replace(re,function(){n++;return b;});if(nv!==v)t.nodeValue=nv;});
 if(n)changed();return n;
};

// ---------------------------------------------------------------- serializatsiya
function rgb2hex(c){var m=(c||'').match(/\d+(\.\d+)?/g);if(!m||m.length<3)return '000000';return [0,1,2].map(function(i){var h=Math.round(parseFloat(m[i])).toString(16);return h.length<2?'0'+h:h;}).join('').toUpperCase();}
function isBlock(el){return /^(P|DIV|H[1-6]|TABLE|UL|OL|LI|BLOCKQUOTE|TD|TH|TR|TBODY|THEAD|PRE)$/.test(el.tagName);}
function hasBlockChild(el){for(var i=0;i<el.children.length;i++)if(isBlock(el.children[i]))return true;return false;}
function fmtOf(el){
 var cs=getComputedStyle(el),f={};
 if(parseInt(cs.fontWeight,10)>=600)f.b=1;
 if(cs.fontStyle==='italic'||cs.fontStyle==='oblique')f.i=1;
 var u=false,s=false,bg=null,n=el;
 while(n&&n!==doc){
  var c2=getComputedStyle(n),td=c2.textDecorationLine||c2.textDecoration||'';
  if(td.indexOf('underline')>=0)u=true;
  if(td.indexOf('line-through')>=0)s=true;
  if(!isBlock(n)&&!bg){var b=c2.backgroundColor;if(b&&b!=='rgba(0, 0, 0, 0)'&&b!=='transparent')bg=b;}
  if(isBlock(n))break;
  n=n.parentElement;
 }
 if(u)f.u=1;if(s)f.s=1;
 var col=rgb2hex(cs.color);if(col!=='000000')f.color=col;
 if(bg)f.hl=rgb2hex(bg);
 var sz=Math.round(parseFloat(cs.fontSize)*1.5);
 var va=cs.verticalAlign;
 if(va==='super'||va==='sub'){f.va=va;sz=Math.round(sz/0.65);}
 f.sz=sz;
 if(cs.textTransform==='uppercase')f.caps=1;
 f.font=(cs.fontFamily||'').split(',')[0].replace(/['"]/g,'').trim();
 return f;
}
function pushText(out,t,f){
 var l=out[out.length-1];
 if(l&&l.t==='r'&&JSON.stringify(l.f)===JSON.stringify(f))l.x+=t;else out.push({t:'r',x:t,f:f});
}
function imgOf(n){
 var o={t:'img',w:Math.round(n.width||n.naturalWidth||100),h:Math.round(n.height||n.naturalHeight||100)};
 var rid=n.getAttribute('data-rid');
 if(rid&&!n.hasAttribute('data-new')){o.rid=rid;}
 else{var m=(n.getAttribute('src')||'').match(/^data:image\/(\w+);base64,(.*)$/);if(m){o.ext=m[1]==='jpeg'?'jpeg':m[1];o.data=m[2];}else o.skip=1;}
 var fl=n.getAttribute('data-float');if(fl)o.fl=fl;
 return o;
}
function one(n,out){
 if(n.nodeType===3){var t=n.nodeValue;if(t)pushText(out,t,fmtOf(n.parentNode));return;}
 if(n.nodeType!==1)return;
 var tg=n.tagName;
 if(tg==='UL'||tg==='OL')return;
 if(tg==='BR'){out.push(n.hasAttribute('data-pb')?{t:'br',pb:1}:{t:'br'});}
 else if(tg==='IMG'){var im=imgOf(n);if(!im.skip)out.push(im);}
 else if(tg==='A'){var a={t:'a',url:n.getAttribute('href')||n.getAttribute('data-href')||'',runs:[]};collectRuns(n,a.runs);out.push(a);}
 else collectRuns(n,out);
}
function collectRuns(node,out){for(var n=node.firstChild;n;n=n.nextSibling)one(n,out);}
function cleanTail(runs){
 if(runs.length&&runs[runs.length-1].t==='br'&&!runs[runs.length-1].pb)runs.pop();
}
function para(el){
 var p={t:'p',runs:[]},tag=el.tagName;
 if(el.getAttribute('data-ps'))p.ps=el.getAttribute('data-ps');else if(/^H[1-6]$/.test(tag))p.ps='Heading'+tag.charAt(1);
 if(el.getAttribute('data-ppr'))p.ppr=el.getAttribute('data-ppr');
 if(el.getAttribute('data-numid')){p.numid=el.getAttribute('data-numid');p.ilvl=el.getAttribute('data-ilvl')||'0';}
 var ta=getComputedStyle(el).textAlign;
 p.jc=(ta==='center')?'center':(ta==='right'||ta==='end')?'right':(ta==='justify')?'both':'left';
 collectRuns(el,p.runs);cleanTail(p.runs);
 return p;
}
function listItems(list,out,depth){
 var ordered=list.tagName==='OL';
 for(var i=0;i<list.children.length;i++){
  var li=list.children[i];
  if(li.tagName==='LI'){
   var p={t:'p',runs:[],numid:ordered?'new-num':'new-bullet',ilvl:String(Math.min(depth,8)),jc:'left'};
   collectRuns(li,p.runs);cleanTail(p.runs);out.push(p);
   for(var k=0;k<li.children.length;k++){var c=li.children[k];if(c.tagName==='UL'||c.tagName==='OL')listItems(c,out,depth+1);}
  }else if(li.tagName==='UL'||li.tagName==='OL'){listItems(li,out,depth+1);}
 }
}
function side(cs,n){
 var st=cs['border'+n+'Style'],w=parseFloat(cs['border'+n+'Width']);
 if(!st||st==='none'||st==='hidden'||!(w>0))return null;
 return {sz:Math.max(2,Math.round(w*0.75*8)),color:rgb2hex(cs['border'+n+'Color']),st:st};
}
function table(el){
 var t={t:'tbl',rows:[],tpr:el.getAttribute('data-tpr')||'',grid:[]};
 var maxc=0,gridRow=null;
 for(var r=0;r<el.rows.length;r++){
  var row=el.rows[r],cells=[],cols=0;
  for(var c=0;c<row.cells.length;c++){
   var td=row.cells[c],cs=getComputedStyle(td),rect=td.getBoundingClientRect();
   var cell={gs:td.colSpan||1,rs:td.rowSpan||1,w:Math.round(rect.width*15),blocks:[]};
   var bg=cs.backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')cell.shd=rgb2hex(bg);
   var va=cs.verticalAlign;if(va==='middle')cell.va='center';else if(va==='bottom')cell.va='bottom';
   var bd={};var s1=side(cs,'Top'),s2=side(cs,'Left'),s3=side(cs,'Bottom'),s4=side(cs,'Right');
   if(s1)bd.top=s1;if(s2)bd.left=s2;if(s3)bd.bottom=s3;if(s4)bd.right=s4;cell.bd=bd;
   walk(td,cell.blocks);
   cells.push(cell);cols+=cell.gs;
  }
  if(cols>maxc){maxc=cols;gridRow=cells;}
  t.rows.push(cells);
 }
 if(gridRow){gridRow.forEach(function(c){for(var k=0;k<c.gs;k++)t.grid.push(Math.round(c.w/c.gs));});}
 return t;
}
function walk(parent,out){
 for(var n=parent.firstChild;n;n=n.nextSibling){
  if(n.nodeType===3){if(n.nodeValue.trim()){var p={t:'p',runs:[],jc:'left'};pushText(p.runs,n.nodeValue,fmtOf(parent.nodeType===1?parent:doc));out.push(p);}continue;}
  if(n.nodeType!==1)continue;
  if(n.hasAttribute('data-pgsp'))continue;
  var tg=n.tagName;
  if(tg==='P'||/^H[1-6]$/.test(tg)){
   if(n.hasAttribute('data-filler')&&!n.textContent.trim()&&!n.querySelector('img'))continue;
   out.push(para(n));
  }
  else if(tg==='TABLE')out.push(table(n));
  else if(tg==='UL'||tg==='OL')listItems(n,out,0);
  else if(tg==='DIV'||tg==='BLOCKQUOTE'||tg==='PRE'){if(hasBlockChild(n))walk(n,out);else out.push(para(n));}
  else if(tg==='BR'){out.push({t:'p',runs:[],jc:'left'});}
  else{var q={t:'p',runs:[],jc:'left'};one(n,q.runs);cleanTail(q.runs);if(q.runs.length)out.push(q);}
 }
}
window.serialize=function(){
 rmSpacers();renumber();
 var blocks=[];walk(doc,blocks);
 var res=JSON.stringify({blocks:blocks});setTimeout(paginate,50);return res;
};
window.isDirty=function(){return dirty;};
renumber();
post('ready','1');
})();
