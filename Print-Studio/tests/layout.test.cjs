const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..');
const sb={console,setTimeout,clearTimeout,Uint8Array,ArrayBuffer,Date,TextEncoder,TextDecoder};vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root,'libs/pdf-lib.js'),'utf8'),sb);
vm.runInContext(fs.readFileSync(path.join(root,'imposition.js'),'utf8'),sb);
const result=vm.runInContext(`(()=>{
 function check(ok, msg){if(!ok)throw Error(msg);}
 let tests=0;
 for(const mode of ['booklet','stack','nup'])for(const dims of [[4,4],[4,2],[2,2],[2,1],[6,3],[1,1],[3,3]])for(const n of [1,3,4,8,12,15,16,17,20,24,31,32,33,37,63,64,65,101])for(const flip of ['long','short'])for(const duplex of [true,false]){
   const [cols,rows]=dims;if(mode==='booklet'&&cols%2)continue;
   const p=makePlan(Array.from({length:n},(_,i)=>i+1),{paper:'A4',orientation:'auto',cols,rows,mode,flip,duplex,margin:0});
   const all=p.sheets.flatMap(s=>s.front.concat(p.config.duplex?s.back:[])).filter(x=>x&&x.p!==null).map(x=>x.p).sort((a,b)=>a-b);
   check(all.length===n&&all.every((x,i)=>x===i+1),'duplicate or missing '+mode+' '+n);
   if(mode!=='nup'){
     const last=p.sheets.at(-1),g=p.group,G=cols/g,used=p.rem||p.capacity;
     for(let i=0;i<rows*G;i++){const r=Math.floor(i/G),cc=i%G*g;check(!!last.front[r*cols+cc]===(i<used),'not compact');}
     // Independently read cut order using physical position and expected stack blocks.
     const read=[];const fullOrder=blockPlan(rows,G).positions;
     for(const [r,c] of fullOrder)for(let s=0;s<p.full;s++)read.push([p.sheets[s],r,c]);
     if(p.rem){const s=last,fr=Math.floor(p.rem/G),tail=p.rem%G;if(fr)for(const [r,c] of blockPlan(fr,G,'V').positions)read.push([s,r,c]);for(let c=0;c<tail;c++)read.push([s,fr,c]);}
     function front(s,r,c){return s.front[r*cols+c]?.p??null;}
     function back(s,r,c){let rr=p.config.flipX?r:rows-1-r,cc=p.config.flipX?cols-1-c:c;return s.back[rr*cols+cc]?.p??null;}
     if(mode==='booklet'){
       const ascending=[];const descending=[];
       for(const [s,r,c] of read){ascending.push(front(s,r,2*c+1),back(s,r,2*c+1));descending.push(front(s,r,2*c),back(s,r,2*c));}
       const logical=ascending.concat(descending.reverse()).filter(x=>x!==null);
       // Left physical face is T, T-1; ascending is 1,2,...; reverse produces T-1,T.
       check(logical.length===n&&logical.every((v,i)=>v===i+1),'booklet order incorrect '+n+' '+dims+' '+flip);
     }else{
       const logical=[];for(const [s,r,c] of read){logical.push(front(s,r,c));if(p.config.duplex)logical.push(back(s,r,c));}
       check(logical.filter(x=>x!==null).every((v,i)=>v===i+1),'cut order');
     }
   }
   tests++;
 }
 return tests;
})()`,sb);
console.log('Validated '+result+' layouts.');

(async()=>{
  const result=await vm.runInContext(`(async()=>{
    const src=await PDFLib.PDFDocument.create();
    for(let i=1;i<=16;i++){const p=src.addPage([595,842]);p.drawText(String(i),{x:200,y:400,size:50});}
    const plan=makePlan(selectedPages(16,''),{paper:'A4',orientation:'auto',cols:4,rows:4,mode:'booklet',flip:'long',duplex:true,margin:0,guides:true});
    const out=await PDFLib.PDFDocument.load(await renderPDF(src,plan));
    return {sides:out.getPageCount(),unused:plan.sheets[0].front.slice(8).every(x=>x===null)&&plan.sheets[0].back.slice(8).every(x=>x===null)};
  })()`,sb);
  assert.equal(result.sides,2);assert(result.unused);
  console.log('Synthetic PDF export: 2 A4 sides and compact 16-page layout passed.');
})().catch(e=>{console.error(e);process.exit(1)});
