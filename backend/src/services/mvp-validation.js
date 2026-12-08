import {HttpError} from '../lib/http-error.js';

const OBJECT_ID=/^[a-f\d]{24}$/i;
const ISO_INSTANT=/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;
const EMAIL=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function requireObjectId(value) {
 if(typeof value!=='string'||!OBJECT_ID.test(value)) throw new HttpError(400,'INVALID_ID','Invalid identifier');
 return value;
}
export function requireBody(value,fields) {
 if(!value||typeof value!=='object'||Array.isArray(value)) throw new HttpError(400,'INVALID_BODY','JSON object expected');
 if(Object.keys(value).some(k=>!fields.includes(k))) throw new HttpError(422,'UNKNOWN_FIELD','Unknown or forbidden field');
 return value;
}
export function textField(value,name,min=1,max=2000) {
 if(typeof value!=='string'||value.trim().length<min||value.trim().length>max) throw new HttpError(422,'INVALID_'+name.toUpperCase(),name+' must contain '+min+'-'+max+' characters');
 return value.trim();
}
function validDay(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function dateField(value,name) {
 const match=typeof value==='string'&&ISO_INSTANT.exec(value);
 if(!match||!validDay(match[1])||!Number.isFinite(Date.parse(value))){
  throw new HttpError(422,'INVALID_DATE',name+' requires a valid ISO date-time with timezone');
 }
 return new Date(value);
}
export function eventInput(input,now=new Date()) {
 requireBody(input,['title','description','venue','startsAt','endsAt','registrationOpensAt','registrationClosesAt','capacity','societyId']);
 const title=textField(input.title,'title',3,150);
 const description=textField(input.description,'description',10,5000);
 const venue=textField(input.venue,'venue',2,250);
 const startsAt=dateField(input.startsAt,'startsAt');
 const endsAt=dateField(input.endsAt,'endsAt');
 const registrationOpensAt=dateField(input.registrationOpensAt,'registrationOpensAt');
 const registrationClosesAt=dateField(input.registrationClosesAt,'registrationClosesAt');
 const capacity=input.capacity;
 if(!Number.isInteger(capacity)||capacity<1||capacity>100000) throw new HttpError(422,'INVALID_CAPACITY','Capacity must be 1-100000');
 if(!(startsAt>now && endsAt>startsAt && registrationOpensAt<registrationClosesAt && registrationClosesAt<=startsAt && registrationClosesAt>now))
  throw new HttpError(422,'INVALID_EVENT_DATES','Check future event and chronological registration dates');
 const societyId=input.societyId??null;
 if(societyId!==null) requireObjectId(societyId);
 return {title,description,venue,startsAt,endsAt,registrationOpensAt,registrationClosesAt,capacity,societyId};
}
export function registrationInput(input,email,userRegistrationNo=null) {
 requireBody(input,['universityEmail','registrationNo']);
 if(typeof input.universityEmail!=='string'||!EMAIL.test(input.universityEmail.trim())) throw new HttpError(422,'INVALID_EMAIL','University email required');
 const normalized=input.universityEmail.trim().toLowerCase();
 if(normalized!==email.toLowerCase()) throw new HttpError(403,'EMAIL_MISMATCH','Use your verified university email');
 let registrationNo=userRegistrationNo??null;
 if(input.registrationNo!==undefined&&input.registrationNo!==null){
  registrationNo=textField(input.registrationNo,'registrationNo',3,40).toUpperCase();
  if(userRegistrationNo && userRegistrationNo.toUpperCase()!==registrationNo) throw new HttpError(422,'REGISTRATION_MISMATCH','Registration number must match your profile');
 }
 return {universityEmailNormalized:normalized,registrationNoSnapshot:registrationNo};
}
export function announcementInput(input) {
 requireBody(input,['title','body','scope','departmentId','societyId']);
 const title=textField(input.title,'title',3,180),body=textField(input.body,'body',5,10000);
 if(!['university','department','society'].includes(input.scope)) throw new HttpError(422,'INVALID_SCOPE','Invalid audience scope');
 const departmentId=input.departmentId??null,societyId=input.societyId??null;
 if(departmentId!==null) requireObjectId(departmentId);
 if(societyId!==null) requireObjectId(societyId);
 if(input.scope==='society' && (!societyId||departmentId)) throw new HttpError(422,'INVALID_SCOPE','Society scope needs a society only');
 if(input.scope==='department' && (!departmentId||societyId)) throw new HttpError(422,'INVALID_SCOPE','Department scope needs a department only');
 if(input.scope==='university'&&(departmentId||societyId)) throw new HttpError(422,'INVALID_SCOPE','University scope cannot have a narrower target');
 return {title,body,scope:input.scope,departmentId,societyId};
}
export function pagination(query){
 const page=query.page===undefined?1:Number(query.page),limit=query.limit===undefined?20:Number(query.limit);
 if(!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100) throw new HttpError(400,'INVALID_PAGINATION','Page or limit is invalid');
 return {page,limit,skip:(page-1)*limit};
}
export function eventBrowseQuery(query,now=new Date()){
 const allowed=['page','limit','q','when','from','to','societyId'];
 if(Object.keys(query).some(key=>!allowed.includes(key)||typeof query[key]!=='string')){
  throw new HttpError(400,'INVALID_EVENT_FILTER','Unsupported event filter');
 }
 const paging=pagination(query);
 const when=query.when??'all';
 const search=(query.q??'').trim();
 if(!['all','upcoming','past'].includes(when)||search.length>80){
  throw new HttpError(400,'INVALID_EVENT_FILTER','Invalid event search or date filter');
 }
 const filter={};
 if(query.societyId!==undefined){
  requireObjectId(query.societyId);
  filter.societyId=query.societyId;
 }
 if(query.from!==undefined || query.to!==undefined){
  const midnight=value=>{
   return validDay(value)?Date.parse(value+'T00:00:00+05:00'):NaN;
  };
  const start=midnight(query.from),end=midnight(query.to);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>41*86400000){
   throw new HttpError(400,'INVALID_EVENT_RANGE','Choose a campus date range of 1 to 42 days');
  }
  filter.startsAt={$lt:new Date(end+86400000)};
  filter.endsAt={$gt:new Date(start)};
 }
 if(when==='upcoming' && !(filter.endsAt?.$gt > now))filter.endsAt={$gt:now};
 if(when==='past')filter.endsAt={...filter.endsAt,$lte:now};
 if(search){
  const literal=search.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&');
  filter.$or=['title','venue'].map(key=>({[key]:{$regex:literal,$options:'i'}}));
 }
 return {...paging,filter,sort:when==='past'?{startsAt:-1,_id:-1}:{startsAt:1,_id:1}};
}
export function announcementBrowseQuery(query){
 const allowed=['page','limit','q','scope'];
 if(Object.keys(query).some(key=>!allowed.includes(key)||typeof query[key]!=='string')){
  throw new HttpError(400,'INVALID_ANNOUNCEMENT_FILTER','Unsupported announcement filter');
 }
 const scope=query.scope??'all';
 const search=(query.q??'').trim();
 if(!['all','university','department','society'].includes(scope)||search.length>80){
  throw new HttpError(400,'INVALID_ANNOUNCEMENT_FILTER','Invalid announcement search or audience');
 }
 const filter={};
 if(scope!=='all')filter.scope=scope;
 if(search){
  const literal=search.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&');
  filter.$or=['title','body'].map(key=>({[key]:{$regex:literal,$options:'i'}}));
 }
 return {...pagination(query),filter};
}
export function availability(event,now=new Date()){
 return {isFull:event.confirmedCount>=event.capacity,registrationOpen:event.status==='published'&&now>=event.registrationOpensAt&&now<event.registrationClosesAt&&now<event.startsAt&&event.confirmedCount<event.capacity};
}
export function eventView(doc,now=new Date()){
 const event=doc.toObject?doc.toObject():doc;
 return {id:String(event._id),title:event.title,description:event.description,venue:event.venue,startsAt:event.startsAt,endsAt:event.endsAt,registrationOpensAt:event.registrationOpensAt,registrationClosesAt:event.registrationClosesAt,capacity:event.capacity,confirmedCount:event.confirmedCount,status:event.status,...availability(event,now)};
}
export function registrationView(doc){
 const r=doc.toObject?doc.toObject():doc;
 return {id:String(r._id),eventId:String(r.eventId),studentId:String(r.studentId),status:r.status,confirmedAt:r.confirmedAt};
}
export function registeredEventView(event){
 if(!event)return null;
 return {title:event.title,venue:event.venue,startsAt:event.startsAt,endsAt:event.endsAt,status:event.status};
}
export function announcementView(doc){
 const a=doc.toObject?doc.toObject():doc;
 return {id:String(a._id),title:a.title,body:a.body,scope:a.scope,status:a.status,publishedAt:a.publishedAt};
}

export function privateRegistrationView(doc){
 const r=doc.toObject?doc.toObject():doc;
 return {...registrationView(r),...(r.checkedInAt ? {checkedInAt:r.checkedInAt} : {}),studentName:r.studentNameSnapshot,
  universityEmail:r.universityEmailNormalized,registrationNo:r.registrationNoSnapshot};
}
