import test from 'node:test';
import assert from 'node:assert/strict';
import {callApi,readBoundedBlob,downloadMarketplacePhoto} from '../src/api.js';

const user={getIdToken:async()=>'fixture'};
test('API responses require data and preserve server errors and pagination',async t=>{
 const fetch=t.mock.method(globalThis,'fetch');
 const respond=(body,status=200)=>fetch.mock.mockImplementation(async()=>Response.json(body,{status}));
 for(const body of [null,[],{},'invalid']){
  respond(body);
  await assert.rejects(callApi('/events',user),/invalid response/);
 }
 respond({data:[],meta:{page:2}});
 assert.deepEqual(await callApi('/events',user,{includeMeta:true}),{data:[],meta:{page:2}});
 respond({error:{code:'CHANGED',message:'Refresh and retry'}},409);
 await assert.rejects(callApi('/events',user),{code:'CHANGED',status:409,message:'Refresh and retry'});
});

test('request deadlines cover token acquisition and response bodies without replaying mutations',async t=>{
 let calls=0;
 const mock=t.mock.method(globalThis,'fetch',async(_url,options)=>{
  calls++;
  return new Response(new ReadableStream({start(controller){
   options.signal.addEventListener('abort',()=>controller.error(options.signal.reason),{once:true});
  }}),{headers:{'Content-Type':'application/json'}});
 });
 const slowUser={getIdToken:()=>new Promise(()=>{})};
 await assert.rejects(callApi('/events',slowUser,{timeoutMs:20}),{code:'NETWORK_TIMEOUT'});
 assert.equal(calls,0);
 await assert.rejects(callApi('/events',user,{method:'POST',body:{title:'test'},timeoutMs:20}),{code:'NETWORK_TIMEOUT'});
 assert.equal(calls,1);
 assert.equal(mock.mock.calls[0].arguments[1].signal.aborted,true);
});

test('authentication cannot be overridden by a caller header',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({data:[]}));
 await callApi('/events',user,{headers:{authorization:'Bearer wrong','Idempotency-Key':'fixture-key'}});
 const headers=new Headers(fetch.mock.calls[0].arguments[1].headers);
 assert.equal(headers.get('authorization'),'Bearer fixture');
 assert.equal(headers.get('idempotency-key'),'fixture-key');
 await assert.rejects(callApi('/events',{getIdToken:async()=>''}),{code:'AUTH_REQUIRED'});
 assert.equal(fetch.mock.calls.length,1);
});

test('file downloads reject oversized streams even without a content length',async()=>{
 const stream=new ReadableStream({start(controller){
  controller.enqueue(new Uint8Array(6));controller.enqueue(new Uint8Array(6));controller.close();
 }});
 const response=new Response(stream,{headers:{'Content-Type':'image/png'}});
 await assert.rejects(readBoundedBlob(response,10,'Photo is too large.'),/Photo is too large/);
 const exact=await readBoundedBlob(new Response(new Uint8Array(10),{headers:{'Content-Type':'image/png'}}),10,'Too large');
 assert.equal(exact.size,10);
 assert.equal(exact.type,'image/png');
});

test('marketplace image downloads validate declared size and media type',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(2),{headers:{'Content-Type':'image/png','Content-Length':String(3*1024*1024)}}));
 await assert.rejects(downloadMarketplacePhoto(user,'a'.repeat(24)),/Photo is too large/);
 fetch.mock.mockImplementation(async()=>new Response('not an image',{headers:{'Content-Type':'text/plain'}}));
 await assert.rejects(downloadMarketplacePhoto(user,'a'.repeat(24)),/Unexpected photo format/);
});
