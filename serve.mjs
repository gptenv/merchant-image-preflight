import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import worker from './worker.mjs';
createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:18878');
  if(req.method==='GET'&&['/','/app.js'].includes(url.pathname)){
   const file=url.pathname==='/'?'web/index.html':'web/app.bundle';
   res.writeHead(200,{'content-type':url.pathname==='/'?'text/html':'text/javascript'});
   res.end(await readFile(new URL(file,import.meta.url)));return;
  }
  const parts=[];for await(const p of req)parts.push(p);
  const response=await worker.fetch(new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(parts)}),{});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end(e.message)}
}).listen(18878,'127.0.0.1',()=>console.log('http://127.0.0.1:18878'));
