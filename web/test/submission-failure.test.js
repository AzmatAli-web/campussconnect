import test from 'node:test';
import assert from 'node:assert/strict';
import {submissionFailure} from '../src/submission-failure.js';

for(const workflow of ['faculty','registration']){
 test(workflow+' offers retry on network and gateway failures',()=>{
  for(const error of [{code:'NETWORK_UNAVAILABLE'},{code:'NETWORK_TIMEOUT'},{status:502},{status:503},{status:504}]){
   assert.equal(submissionFailure(workflow,error).retry,true);
  }
 });
 test(workflow+' keeps the original validation error',()=>{
  assert.deepEqual(submissionFailure(workflow,{status:422,message:'Invalid input'}),{text:'Invalid input'});
 });
}
test('registration distinguishes a pending retry from a terminal conflict',()=>{
 assert.equal(submissionFailure('registration',{code:'REQUEST_IN_PROGRESS'}).retry,true);
 for(const code of ['REGISTRATION_UNAVAILABLE','ALREADY_REGISTERED','EVENT_NOT_FOUND']){
  assert.equal(submissionFailure('registration',{code}).refresh,true);
 }
});
test('faculty refreshes stale applicants and preserves identity mismatch details',()=>{
 for(const code of ['FACULTY_ALREADY_REVIEWED','FACULTY_NOT_ELIGIBLE']){
  assert.equal(submissionFailure('faculty',{code}).refresh,true);
 }
 assert.deepEqual(submissionFailure('faculty',{code:'TARGET_EMAIL_NOT_VERIFIED',message:'Verify email'}),{text:'Verify email'});
});
