import {HttpError} from '../lib/http-error.js';
import {requireBody,textField} from './mvp-validation.js';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const bad=()=>new HttpError(422,'INVALID_PLANNER','Invalid planner data. Review your local deadlines and goals.');
export function plannerRevision(value){
 if(!Number.isSafeInteger(value)||value<0||value>=Number.MAX_SAFE_INTEGER)throw bad();
 return value;
}
function day(value,monday=false){
 if(typeof value!=='string'||!/^20\d\d-\d\d-\d\d$/.test(value))throw bad();
 const date=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(date.valueOf())||date.toISOString().slice(0,10)!==value||(monday&&date.getUTCDay()!==1))throw bad();
 return value;
}
function id(value){if(typeof value!=='string'||!uuid.test(value))throw bad();return value;}
function done(value){if(typeof value!=='boolean')throw bad();return value;}
function list(value,max,convert){
 if(!Array.isArray(value)||value.length>max)throw bad();
 const seen=new Set();
 return value.map(row=>{
  const item=convert(row);
  if(seen.has(item.id))throw bad();
  seen.add(item.id);
  return item;
 });
}
export function plannerBackupInput(body){
 const input=requireBody(body,['revision','assignments','goals']);
 const revision=plannerRevision(input.revision);
 const assignments=list(input.assignments,60,row=>{
  requireBody(row,['id','title','course','due','priority','done']);
  if(!['high','medium','low'].includes(row.priority))throw bad();
  return {id:id(row.id),title:textField(row.title,'title',1,100),
   course:textField(row.course,'course',0,40),due:day(row.due),priority:row.priority,done:done(row.done)};
 });
 const weeks=new Map();
 const goals=list(input.goals,120,row=>{
  requireBody(row,['id','title','week','assignmentId','done']);
  const week=day(row.week,true);
  weeks.set(week,(weeks.get(week)||0)+1);
  if(weeks.get(week)>12||weeks.size>52)throw bad();
  return {id:id(row.id),title:textField(row.title,'title',1,100),
   week,assignmentId:row.assignmentId===null?null:id(row.assignmentId),done:done(row.done)};
 });
 // A deleted assignment may still be linked by a local goal. Preserve that link
 // instead of silently dropping or marking the goal as complete.
 return {revision,assignments,goals};
}
