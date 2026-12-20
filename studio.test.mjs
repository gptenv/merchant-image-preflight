import test from 'node:test';
import assert from 'node:assert/strict';
import {inspect,checkUrl,resize,report,compare,csv} from './core.mjs';
import worker from './worker.mjs';
const item={id:'shoe',width:700,height:900,bytes:120000,mime:'image/jpeg',role:'primary'};
test('dated minimum and documented limits',()=>{
 assert.ok(inspect({...item,width:300},'2026-12-20').issues.some(i=>i.code==='minimum_size'&&i.severity==='upcoming'));
 assert.ok(inspect({...item,width:300},'2027-01-31').issues.some(i=>i.code==='minimum_size'&&i.severity==='error'));
 assert.ok(inspect({...item,width:9000,height:9000,bytes:17000000},'2027-02-01').issues.some(i=>i.code==='pixel_limit'));
 assert.ok(inspect({...item,hasOverlay:true}).issues.some(i=>i.code==='promotional_overlay'));
});
test('URL checks and non-upscaling resize',()=>{
 assert.ok(checkUrl('javascript:alert(1)').issues.length);
 assert.equal(resize({width:500,height:1000}).content.width,500);
 assert.equal(resize({width:3000,height:1500}).content.height,750);
});
test('batch duplicate hashes, revision comparison and CSV safety',()=>{
 const sha256='a'.repeat(64),a={items:[{...item,sha256},{...item,id:'=formula',sha256}]};
 assert.equal(report(a).duplicates.length,1);
 assert.ok(csv(report(a)).includes("'=formula"));
 assert.deepEqual(compare(a,{items:[{...item,hasOverlay:true}]}).removed,['=formula']);
 assert.throws(()=>report(a,1));assert.throws(()=>inspect(item,'2026-02-31'));
});
const req=(p,data)=>worker.fetch(new Request('https://example.test'+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),{});
test('MCP discovery and payment boundary',async()=>{
 let r=await req('/mcp',{jsonrpc:'2.0',id:1,method:'tools/list'});assert.equal((await r.json()).result.tools.length,8);
 r=await req('/v1/preview',{items:[item]});assert.equal(r.status,200);
 r=await req('/v1/image-report',{items:[item]});assert.equal(r.status,402);
 r=await req('/v1/checkout',{items:[item]});assert.equal(r.status,503);
});
