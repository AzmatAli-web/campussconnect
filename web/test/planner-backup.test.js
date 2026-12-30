import test from 'node:test';
import assert from 'node:assert/strict';
import {localPlanner,restorePlanner,checkedCloud,previousPlanner} from '../src/planner-backup.js';
const key='campusconnect:assignment-planner:v1:campus:student';
const goalKey=key.replace(':assignment-planner:',':weekly-goals:');
const a={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',title:'Private',course:'CS',due:'2027-01-10',priority:'high',done:false};
const g={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Study',week:'2027-01-04',assignmentId:a.id,done:false};
const cloud={revision:1,hasBackup:true,assignments:[a],goals:[g]};
function store(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
test('restore is explicit, preserves previous local data and stays account scoped',()=>{
 const s=store(),before=localPlanner(key,s);
 s.setItem('other-account','untouched');
 restorePlanner(key,cloud,before,s);
 assert.deepEqual(localPlanner(key,s).assignments,[a]);
 assert.deepEqual(localPlanner(key,s).goals,[g]);
 assert.equal(s.getItem('other-account'),'untouched');
 assert.deepEqual(JSON.parse(s.getItem(key+':before-cloud-restore')),[null,null]);
 const previous=previousPlanner(key,s);
 restorePlanner(key,previous,localPlanner(key,s),s);
 assert.deepEqual(localPlanner(key,s).assignments,[]);
 assert.deepEqual(previousPlanner(key,s).assignments,[a]);
});
test('reject stale local edits, malformed backup and invalid local data',()=>{
 const s=store(),before=localPlanner(key,s);
 s.setItem(key,JSON.stringify([a]));
 assert.throws(()=>restorePlanner(key,cloud,before,s),/Local planner changed/);
 assert.throws(()=>checkedCloud(key,{...cloud,assignments:[a,a]}));
 s.setItem(goalKey,'broken');
 assert.throws(()=>localPlanner(key,s));
});
test('restore rolls back after a storage write failure',()=>{
 const s=store(),before=localPlanner(key,s),write=s.setItem;
 s.setItem=(k,v)=>{if(k===goalKey)throw Error('storage full');write(k,v);};
 assert.throws(()=>restorePlanner(key,cloud,before,s),/previous planner was retained/);
 assert.deepEqual(localPlanner(key,s).assignments,[]);
});
