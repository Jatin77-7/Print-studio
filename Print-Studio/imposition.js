const PAPER={A3:[297,420],A4:[210,297],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]};
const PT=72/25.4;
const power2=n=>n>0&&(n&(n-1))===0;
function selectedPages(n, range=''){
 if(!range.trim())return Array.from({length:n},(_,i)=>i+1);
 const result=[],seen=new Set();
 for(const token of range.split(',')){
   const m=token.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/);
   if(!m)throw Error('Use page numbers or ranges, for example 1-8,11,14-16.');
   const a=Number(m[1]),b=Number(m[2]||m[1]);if(a<1||a>n||b<1||b>n)throw Error('Page range is outside 1–'+n+'.');
   for(let i=a;;i+=a<=b?1:-1){if(seen.has(i))throw Error('Page '+i+' is selected twice. Duplicate pages are not allowed.');seen.add(i);result.push(i);if(i===b)break;}
 }
 return result;
}
function blockPlan(rows,cols,first='H',startRow=0,startCol=0){
 let steps=[],rects=[{r:startRow,c:startCol,h:rows,w:cols}];
 if(power2(rows)&&power2(cols)){
   let a=first,h=rows,w=cols;
   while(h>1||w>1){
     if(a==='H'&&h===1)a='V';else if(a==='V'&&w===1)a='H';
     const one=[],two=[];
     for(const q of rects){
       if(a==='H'){one.push({...q,h:q.h/2});two.push({...q,r:q.r+q.h/2,h:q.h/2});}
       else{one.push({...q,w:q.w/2});two.push({...q,c:q.c+q.w/2,w:q.w/2});}
     }
     rects=[...one,...two];
     steps.push(a==='H'?'Cut horizontally in half; place TOP stack on BOTTOM stack.':'Cut vertically in half; place LEFT stack on RIGHT stack.');
     if(a==='H')h/=2;else w/=2;
     a=a==='H'?'V':'H';
   }
 }else{
   rects=[];
   for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)rects.push({r:startRow+r,c:startCol+c,h:1,w:1});
   if(rows>1)steps.push('Cut into '+rows+' equal horizontal rows; stack in top-to-bottom order.');
   if(cols>1)steps.push('Cut into '+cols+' equal vertical columns; stack in left-to-right order.');
 }
 return {positions:rects.map(q=>[q.r,q.c]),steps};
}
function config(raw){
 const c={...raw};let [w,h]=c.paper==='Custom'?[+c.paperW,+c.paperH]:PAPER[c.paper]||PAPER.A4;
 if(!(w>=50&&h>=50&&w<=1200&&h<=1200))throw Error('Paper dimensions must be between 50 and 1200 mm.');
 if(c.orientation==='landscape'){[w,h]=[Math.max(w,h),Math.min(w,h)];}
 else if(c.orientation==='portrait'){[w,h]=[Math.min(w,h),Math.max(w,h)];}
 else if(c.paper!=='Custom'){const a=Math.min(w,h)/Math.max(w,h),ratio=c.rows/c.cols;const land=Math.abs(Math.log(ratio/a/0.7071))<Math.abs(Math.log(a*ratio/0.7071));[w,h]=land?[Math.max(w,h),Math.min(w,h)]:[Math.min(w,h),Math.max(w,h)];}
 c.W=w*PT;c.H=h*PT;c.paperW=w;c.paperH=h;
 c.rows=+c.rows;c.cols=+c.cols;c.margin=+c.margin||0;
 if(!Number.isInteger(c.rows)||!Number.isInteger(c.cols)||c.rows<1||c.cols<1||c.rows>8||c.cols>8)throw Error('Grid rows and columns must be whole numbers from 1 to 8.');
 if(c.mode==='booklet'&&c.cols%2)throw Error('Booklet mode requires an even number of columns (each folded piece has 2 pages).');
 if(c.margin<0||c.margin*2>=Math.min(w/c.cols,h/c.rows))throw Error('Page inset is too large for this grid.');
 c.duplex=c.mode==='booklet'||!!c.duplex;
 c.flipX=(c.flip==='long')===(h>=w);
 return c;
}
function makePlan(numbers,raw){
 const c=config(raw),n=numbers.length,R=c.rows,C=c.cols,book=c.mode==='booklet',seq=c.mode==='nup',group=book?2:1,G=C/group,cap=R*G,per=book?4:c.duplex?2:1;
 const sheets=[],steps=[],num=i=>numbers[i-1]??null;
 let full=0,rem=0,leaves=0,padded=0;
 function newSheet(){const s={front:Array(R*C).fill(null),back:Array(R*C).fill(null),frontPieces:[],backPieces:[]};sheets.push(s);return s;}
 function set(s,side,r,col,p,rot=0){s[side][r*C+col]={p,rot};}
 function physicalBack(s,r,col,p){const br=c.flipX?r:R-1-r,bc=c.flipX?C-1-col:col;set(s,'back',br,bc,p,c.flipX?0:180);}
 function piece(s,r,g,k){
   const col=g*group;
   s.frontPieces.push([r,col,group]);
   if(c.duplex)s.backPieces.push([c.flipX?r:R-1-r,c.flipX?C-col-group:col,group]);
   if(book){
     const t=leaves*4;
     set(s,'front',r,col,num(t-2*k));set(s,'front',r,col+1,num(1+2*k));
     physicalBack(s,r,col,num(t-1-2*k));physicalBack(s,r,col+1,num(2+2*k));
   }else{
     set(s,'front',r,col,num(k*per+1));
     if(c.duplex)physicalBack(s,r,col,num(k*per+2));
   }
 }
 if(seq){
   const perSheet=R*C*(c.duplex?2:1),count=Math.ceil(n/perSheet);
   for(let s=0;s<count;s++){
      const sh=newSheet();
      for(let side of c.duplex?['front','back']:['front'])for(let i=0;i<R*C;i++){
        const k=s*perSheet+(side==='back'?R*C:0)+i+1;
        if(k<=n){set(sh,side,Math.floor(i/C),i%C,num(k));sh[side+'Pieces'].push([Math.floor(i/C),i%C,1]);}
      }
   }
   steps.push('No cutting required. Read pages in row order, front then back.');
 }else{
   leaves=Math.ceil(n/per);padded=leaves*per-n;full=Math.floor(leaves/cap);rem=leaves%cap;
   const plan=blockPlan(R,G);
   for(let s=0;s<full;s++)newSheet();
   for(let i=0;i<cap;i++)for(let s=0;s<full;s++){const [r,g]=plan.positions[i];piece(sheets[s],r,g,i*full+s);}
   if(full){
     steps.push('FULL SHEETS ('+full+'): Stack front-side up, first printed sheet on top. Keep top edges aligned.');
     steps.push(...plan.steps);
   }
   if(rem){
     const sh=newSheet(),fr=Math.floor(rem/G),tail=rem%G;let k=full*cap;
     steps.push('LAST SHEET: Process separately, front-side up.');
     if(fr>0){
       const top=blockPlan(fr,G,'V');
       if(fr<R)steps.push('Cut horizontally after row '+fr+' (from the top). Keep the top '+fr+' row'+(fr===1?'':'s')+' as one block.');
       steps.push(...top.steps);
       for(const [r,g] of top.positions)piece(sh,r,g,k++);
     }
     if(tail){
       steps.push('Keep row '+(fr+1)+' only from the remaining paper. Cut off its unused right strip after '+tail+' piece'+(tail===1?'':'s')+'.');
       if(tail>1)steps.push('Cut this strip into '+tail+' equal pieces; stack left to right.');
       for(let g=0;g<tail;g++)piece(sh,fr,g,k++);
       if(fr)steps.push('Place the final row pieces UNDER the completed upper block.');
     }
     if(!tail&&fr<R)steps.push('Keep the unprinted bottom portion for reuse.');
     if(tail&&fr+1<R)steps.push('Keep the unprinted rows below for reuse.');
     if(full)steps.push('Place the last-sheet stack UNDER the full-sheet stack.');
   }
   if(book)steps.push('Staple along the vertical centre fold, then fold with the first selected page outside.');
   else steps.push('The cut pieces are now stacked in document order. No folding required.');
 }
 return {config:c,n,sheets,steps,leaves,padded,full,rem,capacity:cap,per,group};
}
async function renderPDF(src,plan){
 const c=plan.config,W=c.W,H=c.H,w=W/c.cols,h=H/c.rows,inset=c.margin*PT;
 const out=await PDFLib.PDFDocument.create(),embedded=new Map();
 async function put(dst,slot,r,col){
   if(!slot||slot.p===null)return;
   const idx=slot.p-1,source=src.getPage(idx);
   if(!source.node.Contents())return;
   if(!embedded.has(idx)){const box=source.getCropBox();embedded.set(idx,await out.embedPage(source,{left:box.x,bottom:box.y,right:box.x+box.width,top:box.y+box.height}));}
   const obj=embedded.get(idx);
   let angle=((-(source.getRotation().angle||0)+slot.rot)%360+360)%360;
   let a=angle*Math.PI/180;
   const dims=theta=>{const cos=Math.cos(theta),sin=Math.sin(theta),corners=[[0,0],[obj.width*cos,obj.width*sin],[-obj.height*sin,obj.height*cos],[obj.width*cos-obj.height*sin,obj.width*sin+obj.height*cos]];const xs=corners.map(x=>x[0]),ys=corners.map(x=>x[1]);return {minX:Math.min(...xs),minY:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};};
   let d=dims(a);const scaleFor=d=>Math.min((w-2*inset)/d.width,(h-2*inset)/d.height);
   if(c.autoRotate){const alt=dims(a+Math.PI/2);if(scaleFor(alt)>scaleFor(d)*1.001){angle=(angle+90)%360;a=angle*Math.PI/180;d=dims(a);}}
   const scale=scaleFor(d),x=col*w+(w-d.width*scale)/2-d.minX*scale,y=H-(r+1)*h+(h-d.height*scale)/2-d.minY*scale;
   dst.drawPage(obj,{x,y,width:obj.width*scale,height:obj.height*scale,rotate:PDFLib.degrees(angle)});
 }
 function guides(dst,pieces){
   if(!c.guides)return;
   const seen=new Set(),color=PDFLib.rgb(.65,.65,.65);
   function line(x1,y1,x2,y2){
      const key=[x1,y1,x2,y2].join(',');if(seen.has(key))return;seen.add(key);
      if((x1===x2&&(x1===0||x1===c.cols))||(y1===y2&&(y1===0||y1===c.rows)))return;
      dst.drawLine({start:{x:x1*w,y:H-y1*h},end:{x:x2*w,y:H-y2*h},thickness:.35,color,dashArray:[2,3]});
   }
   for(const [r,col,g] of pieces){line(col,r,col+g,r);line(col,r+1,col+g,r+1);line(col,r,col,r+1);line(col+g,r,col+g,r+1);}
 }
 for(const sheet of plan.sheets)for(const side of c.duplex?['front','back']:['front']){
   const dst=out.addPage([W,H]);
   for(let i=0;i<sheet[side].length;i++)await put(dst,sheet[side][i],Math.floor(i/c.cols),i%c.cols);
   guides(dst,sheet[side+'Pieces']);
 }
 return out.save();
}
