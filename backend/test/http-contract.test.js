import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {createApp} from '../src/app.js';

test('health, malformed requests, auth failures and throttles have a consistent cache/error contract',async()=>{
 const app=createApp({config:{nodeEnv:'development',corsOrigin:'http://localhost:5173',domains:[]}});
 const live=await request(app).get('/api/v1/health/live');
 assert.equal(live.status,200);
 assert.equal(live.headers['cache-control'],'no-store');
 const ready=await request(app).get('/api/v1/health/ready');
 assert.equal(ready.status,503);
 assert.equal(ready.headers['cache-control'],'no-store');
 const malformed=await request(app).post('/api/v1/auth/bootstrap-profile').set('Content-Type','application/json').send('{');
 assert.equal(malformed.status,400);
 assert.equal(malformed.body.error.code,'INVALID_JSON');
 assert.equal(malformed.headers['cache-control'],'no-store');
 const denied=await request(app).get('/api/v1/events');
 assert.equal(denied.status,503); // Firebase is deliberately absent in this fixture.
 assert.equal(denied.headers['cache-control'],'no-store');
 for(let i=0;i<116;i++){
  const response=await request(app).get('/api/v1/health/live');
  assert.equal(response.status,200);
 }
 const throttled=await request(app).get('/api/v1/health/live');
 assert.equal(throttled.status,429);
 assert.equal(throttled.body.error.code,'RATE_LIMITED');
 assert.equal(throttled.headers['cache-control'],'no-store');
 assert.ok(Number(throttled.headers['retry-after'])>0);
});
