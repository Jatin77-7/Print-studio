const $=id=>document.getElementById(id);
let src=null,plan=null,index=0,loading=false;
const mode=()=>document.querySelector('input[name=mode]:checked').value;
function raw(){
 const layout=$('layout').value;
 const [cols,rows]=layout==='custom'?[+$('cols').value,+$('rows').value]:layout.split(',').map(Number);
 return {mode:mode(),cols,rows,paper:$('paper').value,paperW:+$('paperW').value,paperH:+$('paperH').value,orientation:$('orientation').value,duplex:$('duplex').checked,flip:$('flip').value,margin:$('margin').value,guides:$('guides').checked,autoRotate:$('autoRotate').checked};
}
function status(message,error=false){$('status').textContent=message;$('status').className='status'+(error?' error':'');}
function draw(){
 if(!plan)return;
 const c=plan.config,s=plan.sheets[index];
 $('pageCount').textContent=plan.n;$('sheetCount').textContent=plan.sheets.length;
 const occupied=plan.rem?plan.rem:plan.capacity;
 const nup=c.mode==='nup';
 $('freeCount').textContent=nup?Math.round(100*(1-(plan.n-(plan.sheets.length-1)*c.rows*c.cols*(c.duplex?2:1))/(c.rows*c.cols*(c.duplex?2:1))))+'%':Math.round(100*(1-occupied/plan.capacity))+'%';
 $('freeLabel').textContent=nup?'Last sheet blank slots':'Last sheet reusable';
 $('sheetIndex').textContent='Sheet '+(index+1)+' of '+plan.sheets.length;
 $('prev').disabled=index===0;$('next').disabled=index>=plan.sheets.length-1;
 $('sheets').replaceChildren();
 for(const side of c.duplex?['front','back']:['front']){
   const outer=document.createElement('div');outer.className='sheetwrap';
   const label=document.createElement('div');label.textContent=side==='front'?'Front side':'Back side';outer.append(label);
   const paper=document.createElement('div');paper.className='paper';paper.style.aspectRatio=c.paperW+'/'+c.paperH;paper.style.gridTemplateColumns='repeat('+c.cols+',1fr)';paper.style.gridTemplateRows='repeat('+c.rows+',1fr)';
   for(let i=0;i<s[side].length;i++){
     const slot=s[side][i],cell=document.createElement('div');cell.className='cell '+(!slot?'unused':slot.p===null?'blank':'')+(slot?.rot?' rev':'')+(c.mode==='booklet'&&i%c.cols%2===0?' fold':'');
     if(slot){const x=document.createElement('span');x.textContent=slot.p===null?'Blank':slot.p;cell.append(x);}
     paper.append(cell);
   }
   outer.append(paper);$('sheets').append(outer);
 }
 $('sheets').style.gridTemplateColumns=c.duplex?'':'minmax(0, 320px)';
 $('printinfo').textContent='';
 const title=document.createElement('strong');title.textContent='Adobe Reader / printer settings';$('printinfo').append(title);
 const label=c.paper==='Custom'?c.paperW+' × '+c.paperH+' mm':c.paper;
 $('printinfo').append(label+' • '+(c.paperH>=c.paperW?'Portrait':'Landscape')+' • Actual size (100%) • 1 page per sheet • '+(c.duplex?'Duplex, flip on '+c.flip+' edge':'Single-sided')+'. Do not select Booklet or Multiple again.');
 $('instructions').replaceChildren();
 for(const text of plan.steps){const li=document.createElement('li');li.textContent=text;if(/^(FULL SHEETS|LAST SHEET)/.test(text))li.className='section';$('instructions').append(li);}
}
function refresh(){
 const b=mode()==='booklet';
 $('customPaper').hidden=$('paper').value!=='Custom';$('customGrid').hidden=$('layout').value!=='custom';
 $('duplex').disabled=b;if(b)$('duplex').checked=true;
 $('flipfield').hidden=!$('duplex').checked;
 if(b&&['1,1','3,2','3,3'].includes($('layout').value))$('layout').value='4,4';
 for(const option of $('layout').options)if(option.value!=='custom')option.disabled=b&&Number(option.value.split(',')[0])%2!==0;
 if(!src)return;
 try{
   plan=makePlan(selectedPages(src.getPageCount(),$('range').value),raw());index=Math.min(index,plan.sheets.length-1);
   $('empty').hidden=true;$('result').hidden=false;$('download').disabled=loading;status('');draw();
 }catch(e){plan=null;$('result').hidden=true;$('empty').hidden=false;$('empty').textContent=e.message;$('download').disabled=true;status(e.message,true);}
}
$('file').addEventListener('change',async()=>{
 const file=$('file').files[0];src=null;plan=null;index=0;$('download').disabled=true;$('result').hidden=true;$('empty').hidden=false;
 if(!file){$('fileinfo').textContent='No PDF selected.';$('empty').textContent='Select a PDF to preview page order and unused paper.';return;}
 $('fileinfo').textContent='Reading '+file.name+'…';status('');
 try{src=await PDFLib.PDFDocument.load(new Uint8Array(await file.arrayBuffer()));if(!src.getPageCount())throw Error('No pages found.');
 $('fileinfo').textContent=file.name+' • '+src.getPageCount()+' pages';refresh();}
 catch(e){src=null;$('fileinfo').textContent='Could not open PDF.';status(e.message,true);$('empty').textContent='Choose a readable, unencrypted PDF.';}
});
for(const el of document.querySelectorAll('input:not([type=file]),select'))el.addEventListener('input',refresh);
$('prev').addEventListener('click',()=>{if(index>0){index--;draw();}});
$('next').addEventListener('click',()=>{if(plan&&index<plan.sheets.length-1){index++;draw();}});
$('download').addEventListener('click',async()=>{
 if(!src||!plan||loading)return;loading=true;$('download').disabled=true;status('Preparing your print file…');
 try{
 const p=plan,bytes=await renderPDF(src,p),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');
 a.href=url;a.download=$('file').files[0].name.replace(/\.pdf$/i,'')+'_'+p.config.mode+'_print.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 status('Ready: '+p.sheets.length+' physical sheet'+(p.sheets.length===1?'':'s')+'.'+(p.padded?' '+p.padded+' blank padding page(s) added.':''));
 }catch(e){status('Could not convert: '+e.message,true);}finally{loading=false;$('download').disabled=!plan;}
});
refresh();
