import {readAssignments,writeAssignments} from './assignment-planner.js';
import {goalsKey,readGoals,writeGoals} from './weekly-goals.js';
function memory(){
 const data=new Map();
 return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}
function keys(key){
 if(!key||!goalsKey(key))throw Error('Student planner is unavailable.');
 return [key,goalsKey(key)];
}
export function validatePlanner(key,assignments,goals){
 const [a,g]=keys(key),temp=memory();
 if(!writeAssignments(a,assignments,temp)||!writeGoals(g,goals,temp))
  throw Error('Planner data is invalid or exceeds the supported limits. No data was replaced.');
 return {assignments:readAssignments(a,temp),goals:readGoals(g,temp)};
}
export function localPlanner(key,storage=globalThis.localStorage){
 const [a,g]=keys(key),raw=[storage.getItem(a),storage.getItem(g)];
 const clean=validatePlanner(key,JSON.parse(raw[0]??'[]'),JSON.parse(raw[1]??'[]'));
 return {...clean,raw};
}
export function checkedCloud(key,value){
 if(!value||!Number.isSafeInteger(value.revision)||value.revision<0||typeof value.hasBackup!=='boolean')
  throw Error('Invalid cloud backup response.');
 const clean=validatePlanner(key,value.assignments,value.goals);
 if(!value.hasBackup&&(clean.assignments.length||clean.goals.length))throw Error('Invalid cloud backup response.');
 return {...clean,revision:value.revision,hasBackup:value.hasBackup,updatedAt:value.updatedAt};
}
export function restorePlanner(key,cloud,expected,storage=globalThis.localStorage){
 const [a,g]=keys(key),next=checkedCloud(key,cloud);
 if(!next.hasBackup)throw Error('There is no cloud backup to restore.');
 const before=localPlanner(key,storage);
 if(before.raw.some((value,i)=>value!==expected.raw[i]))throw Error('Local planner changed. Review it and try again.');
 // Keep the exact previous copy before touching either local key.
 const recovery=key+':before-cloud-restore';
 storage.setItem(recovery,JSON.stringify(before.raw));
 try{
  storage.setItem(a,JSON.stringify(next.assignments));
  storage.setItem(g,JSON.stringify(next.goals));
 }catch(err){
  try{for(const [i,k] of [a,g].entries()){
   if(before.raw[i]===null)storage.removeItem(k);else storage.setItem(k,before.raw[i]);
  }}catch{throw Error('Restore interrupted. The previous local copy is saved in the recovery key.');}
  throw Error('Restore failed. The previous planner was retained.');
 }
}

export function previousPlanner(key,storage=globalThis.localStorage){
 keys(key);
 const raw=JSON.parse(storage.getItem(key+':before-cloud-restore')??'null');
 if(raw===null)return null;
 if(!Array.isArray(raw)||raw.length!==2||raw.some(value=>value!==null&&typeof value!=='string'))
  throw Error('Invalid local recovery copy.');
 const clean=validatePlanner(key,JSON.parse(raw[0]??'[]'),JSON.parse(raw[1]??'[]'));
 return {...clean,revision:0,hasBackup:true};
}
