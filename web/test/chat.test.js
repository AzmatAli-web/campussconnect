import test from 'node:test';
import assert from 'node:assert/strict';
import chat from '../api/chat.js';

test('Gemini gateway validates, limits and keeps credentials server-side',async t=>{
 const res={setHeader(){},status(n){this.code=n;return this},json(data){this.data=data}};
 const req={headers:{'content-type':'application/json'},method:'POST',body:{question:'Hello'}};
 const original=process.env.GEMINI_API_KEY;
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
