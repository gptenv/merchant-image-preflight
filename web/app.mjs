import {inspect,report,resize,compare,csv} from '../core.mjs';
const $=id=>document.getElementById(id);
let rows=[],baseline=null,current=null;
const status=s=>$('status').textContent=s;
const download=(bytes,name,type)=>{const u=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)};
const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(n=>n.toString(16).padStart(2,'0')).join('');
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const blob=(c,type='image/png',quality)=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),type,quality));
const input=()=>({items:rows.map(r=>r.meta)});
function refresh(){
 current=rows.length?report(input()):null;
 $('json').disabled=$('csv').disabled=!current||rows.length>8;
 $('baseline').disabled=!current;$('compare').disabled=!current||!baseline;
 $('unlock').hidden=rows.length<=8;$('paylink').hidden=true;
 $('summary').textContent=current?JSON.stringify({images:current.summary.images,errors:current.summary.errors,upcoming:current.summary.upcoming,duplicates:current.duplicates},null,2):'Load images to begin.';
}
function render(){
 $('cards').replaceChildren();
 for(const r of rows){
  const el=document.createElement('article');el.className='card';
  const img=document.createElement('img');img.src=r.url;img.alt='Product image preview';el.append(img);
  const title=document.createElement('h3');title.textContent=r.meta.id;el.append(title);
  const details=document.createElement('small');details.textContent=r.meta.width+' × '+r.meta.height+' · '+Math.round(r.meta.bytes/1000)+' kB';el.append(details);
  const role=document.createElement('select');role.setAttribute('aria-label','Image role');for(const x of ['primary','alternate','lifestyle'])role.add(new Option(x,x));role.value=r.meta.role;role.onchange=()=>{r.meta.role=role.value;refresh();render()};el.append(role);
  const overlay=document.createElement('select');overlay.setAttribute('aria-label','Promotional overlay review');for(const [v,t] of [['unknown','Overlay not reviewed'],['no','No overlay observed'],['yes','Overlay observed']])overlay.add(new Option(t,v));overlay.value=r.meta.hasOverlay===undefined?'unknown':r.meta.hasOverlay?'yes':'no';overlay.onchange=()=>{if(overlay.value==='unknown')delete r.meta.hasOverlay;else r.meta.hasOverlay=overlay.value==='yes';refresh();render()};el.append(overlay);
  const list=document.createElement('ul');for(const i of inspect(r.meta).issues){const li=document.createElement('li');li.className=i.severity;li.textContent=i.message;list.append(li)}el.append(list);
  const fix=document.createElement('button');fix.textContent='Download 1500px white copy';fix.onclick=async()=>{try{
   const bmp=await createImageBitmap(r.file),p=resize(r.meta,1500),c=canvas(1500,1500),ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1500,1500);ctx.drawImage(bmp,Math.floor((1500-p.content.width)/2),Math.floor((1500-p.content.height)/2),p.content.width,p.content.height);bmp.close();
   const b=await blob(c,'image/jpeg',0.92);download(b,r.meta.id.replace(/\.[^.]+$/,'')+'-white.jpg','image/jpeg');status('Copy downloaded. Review the result before submission.');
  }catch(e){status(e.message)}};el.append(fix);
  const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=()=>{URL.revokeObjectURL(r.url);rows=rows.filter(x=>x!==r);refresh();render()};el.append(remove);$('cards').append(el);
 }
}
async function add(file){
 if(rows.length>=128)throw Error('Maximum 128 images');
 if(!file.size||file.size>32000000)throw Error('File must be between 1 byte and 32 MB');
 const bmp=await createImageBitmap(file),w=bmp.width,h=bmp.height;
 if(w*h>80000000){bmp.close();throw Error('Image exceeds local 80 megapixel safety limit')}
 const scale=Math.min(1,256/Math.max(w,h)),sw=Math.max(3,Math.round(w*scale)),sh=Math.max(3,Math.round(h*scale)),c=canvas(sw,sh),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0,sw,sh);bmp.close();
 const pix=ctx.getImageData(0,0,sw,sh).data,lum=new Float32Array(sw*sh);let transparent=0,border=0,white=0,sum=0,sq=0,count=0;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=(y*sw+x)*4,[r,g,b,a]=pix.subarray(i,i+4);lum[y*sw+x]=0.2126*r+0.7152*g+0.0722*b;
  if(a<240)transparent++;
  if(x===0||y===0||x===sw-1||y===sh-1){border++;if(a>=240&&r>=245&&g>=245&&b>=245)white++}
 }
 for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++){const i=y*sw+x,v=lum[i-1]+lum[i+1]+lum[i-sw]+lum[i+sw]-4*lum[i];sum+=v;sq+=v*v;count++}
 const metrics={borderWhiteRatio:white/border,transparentRatio:transparent/(sw*sh),sharpness:Math.max(0,sq/count-(sum/count)**2)};
 let id=file.name,n=2;while(rows.some(r=>r.meta.id===id))id=file.name+'-'+n++;
 const meta={id,width:w,height:h,bytes:file.size,mime:file.type||'application/octet-stream',role:'primary',sha256:await hash(await file.arrayBuffer()),metrics};
 rows.push({file,meta,url:URL.createObjectURL(file)});
}
function clear(){for(const r of rows)URL.revokeObjectURL(r.url);rows=[];baseline=null;refresh();render();status('Ready.')}
$('clear').onclick=clear;
$('files').onchange=async e=>{try{const files=[...e.target.files];if(files.reduce((n,f)=>n+f.size,0)>256000000)throw Error('Selection exceeds 256 MB');for(const f of files)await add(f);status(rows.length+' images reviewed.')}catch(e){status(e.message)}finally{refresh();render();e.target.value=''}};
$('sample').onclick=async()=>{clear();try{for(const [i,size] of [1600,700,320].entries()){
 const c=canvas(size,size),ctx=c.getContext('2d');ctx.fillStyle=i===1?'#c0d3e0':'white';ctx.fillRect(0,0,size,size);ctx.fillStyle=['#317d79','#9c6550','#8663bc'][i];ctx.beginPath();ctx.arc(size/2,size/2,size*.29,0,Math.PI*2);ctx.fill();
 if(i===1){ctx.fillStyle='#111';ctx.font='bold '+size*.09+'px sans-serif';ctx.fillText('SALE',size*.1,size*.18)}
 await add(new File([await blob(c)],'sample-'+(i+1)+'.png',{type:'image/png'}));
 }refresh();render();status('Sample loaded. Mark the visible promotion on sample 2 for a manual finding.')}catch(e){status(e.message)}};
$('json').onclick=()=>download(JSON.stringify(current,null,2),'merchant-preflight.json','application/json');
$('csv').onclick=()=>download(csv(current),'merchant-preflight.csv','text/csv');
$('baseline').onclick=()=>{baseline=structuredClone(input());$('compare').disabled=false;status('Baseline saved in this tab.')};
$('compare').onclick=()=>{try{$('summary').textContent=JSON.stringify(compare(baseline,input()),null,2)}catch(e){status(e.message)}};
async function post(path,headers={}){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(input())});const v=await r.json();if(!r.ok)throw Error(v.error||'Request failed');return v}
$('checkout').onclick=async()=>{try{const r=await post('/v1/checkout');$('paylink').href=r.checkoutUrl;$('paylink').hidden=false;$('session').value=r.sessionId;status('Open checkout, complete payment, then verify here.')}catch(e){status(e.message)}};
$('confirm').onclick=async()=>{try{await post('/v1/stripe-report',{'stripe-checkout-session':$('session').value.trim()});$('json').disabled=$('csv').disabled=false;$('unlock').hidden=true;status('Payment verified for this batch.')}catch(e){status(e.message)}};
