import test from 'node:test';
import assert from 'node:assert/strict';
import {plannerBackupInput,plannerRevision} from '../src/services/planner-backup.js';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const a={id,title:'Deadline',course:'',due:'2027-02-28',priority:'medium',done:false};
const g={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Goal',week:'2027-01-04',assignmentId:id,done:false};
const body={revision:0,assignments:[a],goals:[g]};
test('valid private planner snapshot retains date-only fields and linked goals',()=>{
 assert.deepEqual(plannerBackupInput(body),body);
 assert.deepEqual(plannerBackupInput({...body,assignments:[]}).goals,[g]);
});
test('rejects invalid revisions, ownership fields, invalid dates and duplicated rows',()=>{
 for(const rev of [-1,0.5,'0',null,Number.MAX_SAFE_INTEGER])assert.throws(()=>plannerRevision(rev));
 for(const invalid of [{...body,ownerId:id},{...body,assignments:[a,a]},{...body,assignments:[{...a,due:'2027-02-29'}]},
  {...body,assignments:[{...a,done:'false'}]},{...body,goals:[{...g,week:'2027-01-05'}]},
  {...body,goals:[{...g,assignmentId:'bad'}]},{...body,assignments:[{...a,title:'x'.repeat(101)}]},
  {...body,goals:Array.from({length:13},(_,i)=>({...g,id:'bbbbbbbb-bbbb-4bbb-8bbb-'+String(i).padStart(12,'0')}))}])
  assert.throws(()=>plannerBackupInput(invalid));
});
