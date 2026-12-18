import test from 'node:test';
import assert from 'node:assert/strict';
import chat from '../api/chat.js';

test('Gemini gateway validates, limits and keeps credentials server-side',async t=>{
 const res={setHeader(){},status(n){this.code=n;return this},json(data){this.data=data}};
 const req={headers:{'content-type':'application/json'},method:'POST',body:{question:'Hello'}};
 const original=process.env.GEMINI_API_KEY;
 const google=process.env.GOOGLE_API_KEY;
 t.after(()=>{if(google===undefined)delete process.env.GOOGLE_API_KEY;else process.env.GOOGLE_API_KEY=google});
 delete process.env.GOOGLE_API_KEY;
 t.after(()=>{if(original===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=original});
 delete process.env.GEMINI_API_KEY;
 await chat(req,res);assert.equal(res.code,503);
 process.env.GEMINI_API_KEY='test-only';
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:'Hi'}]}}]}));
 await chat({...req,body:{question:'x'.repeat(1001)}},res);assert.equal(res.code,400);
 await chat({...req,body:{question:'hi',history:['orphan']}},res);assert.equal(res.code,400);
 for(let i=0;i<8;i++)await chat(req,res);
 assert.equal(mock.mock.calls.length,8);
 assert.deepEqual(res.data,{answer:'Hi'});
 const [url,options]=mock.mock.calls[0].arguments;
 assert.ok(!url.includes('test-only'));
 assert.equal(options.headers['x-goog-api-key'],'test-only');
 assert.match(options.body,/CampusConnect/);
 await chat(req,res);assert.equal(res.code,429);
});

test('Google key fallback sends only bounded chat history and suppresses provider errors',async t=>{
 const oldGemini=process.env.GEMINI_API_KEY, oldGoogle=process.env.GOOGLE_API_KEY;
 t.after(()=>{
  for(const [name,value] of [['GEMINI_API_KEY',oldGemini],['GOOGLE_API_KEY',oldGoogle]]){
   if(value===undefined)delete process.env[name];else process.env[name]=value;
  }
 });
 delete process.env.GEMINI_API_KEY;
 process.env.GOOGLE_API_KEY='  fake-test-secret  ';
 const request={headers:{'content-type':'application/json','x-vercel-forwarded-for':'test2'},method:'POST',
  body:{question:'And then?',history:['first','reply'],profile:{name:'private-name'}}};
 const response={setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;}};
 const stub=t.mock.method(globalThis,'fetch',async()=>Response.json({error:'sensitive'},{status:429}));
 await chat(request,response);
 const [,options]=stub.mock.calls[0].arguments;
 assert.equal(options.headers['x-goog-api-key'],'fake-test-secret');
 assert.deepEqual(JSON.parse(options.body).contents.map(p=>p.role),['user','model','user']);
 assert.ok(!options.body.includes('private-name'));
 assert.equal(response.code,429);
 assert.deepEqual(response.data,{error:'Provider limit'});
 await chat({...request,headers:{...request.headers,'sec-fetch-site':'cross-site'}},response);
 assert.equal(response.code,403);
 assert.equal(stub.mock.calls.length,1);
});
