const supported=new Set(['image/jpeg','image/png','image/webp','image/gif','image/bmp','image/tiff']);
const integer=(v,name,max)=>{if(!Number.isSafeInteger(v)||v<1||v>max)throw Error(name+' must be a positive integer up to '+max);return v};
const text=(v,name,max=500)=>{if(typeof v!=='string'||v.length>max)throw Error(name+' must be a string up to '+max+' characters');return v};
export const policy={id:'google-merchant-image-2027',source:'https://support.google.com/merchants/answer/6324350?hl=en',effectiveMinimum:'2027-01-31',minimum:500,recommended:1500,maxPixels:64000000,maxBytes:16000000};
export function inspect(item,asOf=new Date().toISOString().slice(0,10)){
 if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Provide an image metadata object');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||Number.isNaN(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf)throw Error('Invalid asOf date');
 const id=text(item.id,'id',200);if(!id)throw Error('Image id required');
 const width=integer(item.width,'width',1000000),height=integer(item.height,'height',1000000),bytes=integer(item.bytes,'bytes',1000000000);
 const mime=text(item.mime??'','mime',100).toLowerCase(),role=item.role??'primary';if(!['primary','alternate','lifestyle'].includes(role))throw Error('Invalid image role');
 const issues=[],add=(code,severity,message)=>issues.push({code,severity,message});
 if(!supported.has(mime))add('format','error','Format is outside the documented supported list');
 if(bytes>policy.maxBytes)add('file_size','error','File exceeds the conservative 16 MB limit');
 if(width*height>policy.maxPixels)add('pixel_limit','error','Image exceeds 64 megapixels');
 if(width<policy.minimum||height<policy.minimum)add('minimum_size',asOf>=policy.effectiveMinimum?'error':'upcoming','Below the announced 500 × 500 minimum');
 if(width<policy.recommended||height<policy.recommended)add('recommended_size','info','Below the recommended 1500 × 1500 target');
 if(item.url){const url=checkUrl(item.url);for(const issue of url.issues)add(issue.code,issue.severity,issue.message)}
 if(item.hasOverlay===true&&role==='primary')add('promotional_overlay','error','Reviewer marked a promotional overlay on the primary image');
 if(item.hasOverlay===undefined&&role==='primary')add('overlay_review','info','Review manually for promotional text or graphics');
 const metrics=item.metrics;
 if(metrics!==undefined){
  if(!metrics||typeof metrics!=='object')throw Error('Invalid metrics');
  for(const k of ['borderWhiteRatio','transparentRatio','sharpness'])if(metrics[k]!==undefined&&(!Number.isFinite(metrics[k])||metrics[k]<0||(k!=='sharpness'&&metrics[k]>1)))throw Error('Invalid '+k);
  if(metrics.transparentRatio>0.05)add('transparency','info','Review the background appearance on destination surfaces');
  if(metrics.borderWhiteRatio!==undefined&&metrics.borderWhiteRatio<0.6&&role==='primary')add('background_review','info','Sampled border is not predominantly white. Review product presentation');
  if(metrics.sharpness!==undefined&&metrics.sharpness<35)add('sharpness_review','info','Low sampled edge variance. Review focus manually');
 }
 return {id,width,height,bytes,mime,role,issues,summary:{errors:issues.filter(x=>x.severity==='error').length,warnings:issues.filter(x=>x.severity==='upcoming').length,notes:issues.filter(x=>x.severity==='info').length}};
}
export function checkUrl(value){
 const s=text(value,'url',2000),issues=[];let u;
 try{u=new URL(s)}catch{issues.push({code:'url_format',severity:'error',message:'Invalid image URL'});return {issues}}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)issues.push({code:'url_scheme',severity:'error',message:'Use an HTTP(S) URL without credentials'});
 if(/[^\x00-\x7F]/.test(s))issues.push({code:'url_ascii',severity:'info',message:'Encode non-ASCII URL characters'});
 if(u.search)issues.push({code:'url_query',severity:'info',message:'Check that query parameters remain stable'});
 return {issues,host:u.hostname};
}
export function resize(item,target=1500){
 integer(target,'target',4096);const w=integer(item?.width,'width',1000000),h=integer(item?.height,'height',1000000);
 const scale=Math.min(target/w,target/h,1);
 return {source:{width:w,height:h},output:{width:target,height:target},content:{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))},scale,upscaled:false,background:'white',note:'Contain without cropping. Smaller images retain their original pixel dimensions.'};
}
export function report(input,max=128){
 if(!input||!Array.isArray(input.items)||!input.items.length||input.items.length>max)throw Error('Provide 1 to '+max+' images');
 const asOf=input.asOf??new Date().toISOString().slice(0,10),seen=new Set(),hashes=new Map(),duplicates=[];
 const items=input.items.map(item=>{
  const r=inspect(item,asOf);if(seen.has(r.id))throw Error('Duplicate image id: '+r.id);seen.add(r.id);
  if(item.sha256!==undefined){if(!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid SHA-256');if(hashes.has(item.sha256))duplicates.push({id:r.id,match:hashes.get(item.sha256)});else hashes.set(item.sha256,r.id)}
  return r;
 });
 return {policy,asOf,items,duplicates,summary:{images:items.length,errors:items.reduce((n,i)=>n+i.summary.errors,0),upcoming:items.reduce((n,i)=>n+i.summary.warnings,0)},limitations:['Metadata and optional pixel metrics are supplied by the caller.','Google makes final approval decisions. No URL was fetched or overlay detection performed.']};
}
export function compare(before,after){
 const a=report(before),b=report(after),old=new Map(a.items.map(i=>[i.id,i])),cur=new Map(b.items.map(i=>[i.id,i]));
 return {added:[...cur.keys()].filter(k=>!old.has(k)),removed:[...old.keys()].filter(k=>!cur.has(k)),changed:[...cur].filter(([k,v])=>old.has(k)&&JSON.stringify(old.get(k))!==JSON.stringify(v)).map(([k])=>k)};
}
export function csv(r){
 const cell=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 return [['id','width','height','bytes','mime','role','errors','upcoming','issues'],...r.items.map(i=>[i.id,i.width,i.height,i.bytes,i.mime,i.role,i.summary.errors,i.summary.warnings,i.issues.map(x=>x.code).join('|')])].map(row=>row.map(cell).join(',')).join('\r\n');
}
