import {demoMessages} from './demo-messages.js';
import {demoServices} from './demo-services.js';
import {campusTime} from './timetable-today.js';
import {plannerKey, todayAtCampus, writeAssignments} from './assignment-planner.js';
import {goalsKey, thisCampusWeek, writeGoals} from './weekly-goals.js';

const examples=[
 ['Database design report','Database Systems',1,'high'],
 ['Interface prototype','Human–Computer Interaction',3,'medium'],
 ['Sprint retrospective','Software Engineering',5,'medium']
];
const exampleGoals=['Review SQL joins','Practice wireframing','Read chapter 4','Prepare for the lab'];

// Refresh only the original, complete sample sets. Keep students' own rows and edits.
export function prepareDemoPlanner(profile,now=Date.now(),storage){
 const key=plannerKey(profile);
 if(!key)return;
 try{
  const store=storage??globalThis.localStorage;
  const existing=JSON.parse(store.getItem(key)??'null');
  const date=offset=>todayAtCampus(new Date(now+offset*86400000));
  if(existing===null){
   writeAssignments(key,examples.map(([title,course,offset,priority])=>({
    id:crypto.randomUUID(),title,course,priority,done:false,due:date(offset)
   })),store);
  }else if(Array.isArray(existing)){
   const sample=existing.slice(0,examples.length);
   const isDefault=examples.every(([title,course,offset,priority],i)=>{
    const row=sample[i];
    return row?.title===title&&row.course===course&&row.priority===priority&&
      Date.parse(row.due)-Date.parse(sample[0].due)===(offset-1)*86400000;
   });
   if(isDefault&&sample[0].due<date(0)){
    const updated=existing.map((row,i)=>i<examples.length?{...row,due:date(examples[i][2])}:row);
    writeAssignments(key,updated,store);
   }
  }
  const weekly=goalsKey(key),week=thisCampusWeek(new Date(now));
  const goals=JSON.parse(store.getItem(weekly)??'null');
  if(goals===null){
   writeGoals(weekly,exampleGoals.map((title,index)=>({
    id:crypto.randomUUID(),title,week,done:index<2
   })),store);
  }else if(Array.isArray(goals)&&goals.length===exampleGoals.length&&goals[0].week<week&&
   exampleGoals.every((title,i)=>goals[i].title===title&&!goals[i].assignmentId&&goals[i].week===goals[0].week&&goals[i].done===(i<2))){
   writeGoals(weekly,goals.map(goal=>({...goal,week})),store);
  }
 }catch{ /* The planner handles browsers with unavailable storage. */ }
}

export const demoRoles = {
 student:'Student', faculty:'Faculty', societyManager:'Society Manager',
 staff:'Staff', financeOfficer:'Finance Officer', admin:'Administrator'
};

// Keep the demo week useful for comparing gaps, even when opened on a weekend.
function sampleWeek(group,id){
 const subjects=[
  ['CSC303','Database Systems','Room 204','Dr Sana Ali'],
  ['CSC322','Operating Systems Lab','Lab 3','Omar Hassan'],
  ['CSC361','Software Engineering','Room 106','Dr Iqra Shah'],
  ['CSC374','Data Science','Lab 2','Hamza Noor'],
  ['ENG201','Business Writing','Room 112','Sara Khan'],
  ['MTH231','Probability','Room 203','Dr Zain Ahmed']
 ];
 const days=[
  [[0,'09:00'],[1,'11:00'],[2,'14:00']],
  [[3,'08:30'],[4,'10:30'],[5,'13:00']],
  [[0,'09:00'],[2,'12:00'],[3,'14:30']],
  [[5,'10:00'],[1,'12:30'],[4,'14:30']],
  [[2,'08:30'],[0,'11:00']]
 ];
 const current=campusTime(Date.now()).day;
 if(current>5)days[current-1]=days[0];
 return days.flatMap((entries,i)=>entries.map(([index,startTime])=>{
  const [courseCode,courseTitle,room,instructorName]=subjects[index];
  const end=new Date(Date.parse('2026-01-01T'+startTime+':00Z')+90*60000);
  return {...group,id:id(),dayOfWeek:i+1,courseCode,courseTitle,room,instructorName,
   startTime,endTime:end.toISOString().slice(11,16)};
 }));
}

export function createDemoCampus() {
 const id = () => crypto.randomUUID().replaceAll('-','').slice(0,24);
 const universityId = 'dddddddddddddddddddddddd';
 const profiles = Object.fromEntries(Object.keys(demoRoles).map((role,index) => {
  const uid = 'ddddddddddddddddddddddd' + index;
  const email = role.toLowerCase()+'@example.test';
  return [role,{id:uid,_id:uid,universityId,email,emailNormalized:email,fullName:'Demo '+demoRoles[role],
   activeRoles:[role],status:'active',emailVerified:true,facultyVerificationStatus:role==='faculty'?'verified':null}];
 }));
 profiles.student.fullName='Ayesha Khan';
 const group = {term:'Fall 2026',program:'BSE',semester:7,section:'A'};
 const society = {id:id(),name:'Computing Society',slug:'computing-society',description:'Student workshops and campus projects.',status:'active'};
 const demoTime=(days,time)=>new Date(todayAtCampus(new Date(Date.now()+days*86400000))+'T'+time+':00+05:00').toISOString();
 const events = [{id:id(),title:'Campus project showcase',description:'Meet student teams and explore their projects.',
  venue:'CS Auditorium',capacity:40,confirmedCount:0,registrationOpen:true,status:'published',societyId:society.id,organizerId:profiles.societyManager.id,
  startsAt:demoTime(1,'11:00'),endsAt:demoTime(1,'13:00')}];
 const notices = [{id:id(),title:'Welcome to CampusConnect',body:'Registration is open for the campus project showcase.',
  scope:'university',publishedAt:new Date().toISOString()}];
 events.push({...events[0],id:id(),title:'Design thinking workshop',description:'Build a prototype with the Computing Society.',venue:'Innovation Lab',
  startsAt:demoTime(3,'14:30'),endsAt:demoTime(3,'16:30')});
 notices.push({id:id(),title:'Extended library hours',body:'The library is open until 9 pm during exam week.',scope:'university',publishedAt:new Date(Date.now()-86400000).toISOString()});
 const registrations = [];
 const memberships = [];
 const updates = [];
 function notify(type,title,body){
  updates.unshift({id:id(),kind:'personal',type,title,body,createdAt:new Date().toISOString()});
 }
 const messageRequest=demoMessages(profiles);
 const handbook={_id:id(),title:'Campus showcase guide',reference:'Demo student handbook',audience:'campus',status:'approved',text:'The campus project showcase takes place in the CS Auditorium. Open Explore events to reserve a seat.'};
 const readTimes = new Map();
 const collections = {'/events':events,'/announcements':notices,'/societies':[society],
  '/timetable/groups':[group],'/timetable/slots':sampleWeek(group,id),
  '/marketplace':[{id:id(),title:'Scientific calculator',description:'Available for collection at the library.',pricePkr:1500,condition:'good',category:'electronics',status:'published'}],
  '/lost-found-items':[{id:id(),kind:'found',title:'Blue water bottle',description:'Collected after the workshop.',locationText:'CS Auditorium',category:'other',status:'open'}],
  '/me/fees':[{id:id(),invoiceNo:'DEMO-001',title:'Lab materials',term:group.term,dueDate:todayAtCampus(new Date(Date.now()+604800000)),amountPkr:500,paidPkr:0,outstandingPkr:500,status:'unpaid',studentEmail:profiles.student.email}],
  '/me/complaints':[{id:id(),category:'facilities',title:'Projector in Lab 3',description:'The display needs a replacement cable.',status:'submitted',createdAt:new Date().toISOString()}], '/admin/knowledge-sources':[handbook],
  '/admin/users':Object.values(profiles)};
 const services=demoServices({collections,profiles,registrations,id,notify});
 function visitor(role) {
  const userId=profiles[role].id;
  async function demoRequest(path,{method='GET',body={},includeMeta=false}={}) {
   const url=new URL(path,'https://campus.example');
   const route=url.pathname;
   const params=url.searchParams;
   const result=services({role,route,method,body,params});
   if(result!==undefined)return result;
   if(route==='/me'){
    if(method==='PATCH')Object.assign(profiles[role],body);
    return {...profiles[role]};
   }
   if(route==='/knowledge-sources/answer'){
    if(!/showcase|auditorium/i.test(body.question))return {status:'unsupported'};
    return {answer:handbook.text,citation:{id:handbook._id,title:handbook.title,reference:handbook.reference}};
   }
   if(route==='/knowledge-sources/'+handbook._id)return handbook;
   if(route==='/conversations'||route.startsWith('/conversations/'))return messageRequest(role,route,method,body,params);
   if(route==='/notifications'){
    const announcements=notices.map(n=>({...n,kind:'announcement',createdAt:n.publishedAt}));
    const inbox=role==='student'?[...updates,...announcements]:announcements;
    const items=inbox.map(item=>({...item,readAt:readTimes.get(userId+item.id)}));
    return {items,hasMore:false,nextCursor:null};
   }
   const read=route.match(/^\/notifications\/(personal|announcement)\/([^/]+)\/read$/);
   if(read&&method==='POST'){
    const readAt=new Date().toISOString();
    readTimes.set(userId+read[2],readAt);
    return {readAt};
   }
   const ticket=route.match(/^\/staff\/complaints\/([^/]+)$/);
   if(ticket&&method==='PATCH'&&['staff','admin'].includes(role)){
    const item=collections['/me/complaints'].find(row=>row.id===ticket[1]);
    const next={submitted:'in_review',in_review:'resolved',resolved:'closed'};
    if(!item||next[item.status]!==body.status)throw Error('Refresh to see the current case status.');
    const response=body.staffResponse?.trim()||item.staffResponse;
    if(body.status==='resolved'&&!response)throw Error('Add a response before resolving.');
    Object.assign(item,{status:body.status,staffResponse:response});
    notify('complaint_update','Your support request was updated','Open Complaints to see the latest response.');
    return item;
   }
   const join=route.match(/^\/societies\/([^/]+)\/membership-requests$/);
   if(join&&method==='POST'&&role==='student'){
    const group=collections['/societies'].find(row=>row.id===join[1]);
    const previous=memberships.find(row=>row.societyId===join[1]);
    if(!group||!group.status||['pending','active','removed'].includes(previous?.status))throw Error('Membership request unavailable.');
    const request={id:id(),societyId:group.id,societyName:group.name,status:'pending',
     requestedAt:new Date().toISOString(),student:{name:profiles.student.fullName,email:profiles.student.email}};
    memberships.unshift(request);
    return request;
   }
   const cancel=route.match(/^\/me\/society-memberships\/([^/]+)\/withdraw$/);
   if(cancel&&method==='POST'&&role==='student'){
    const item=memberships.find(row=>row.id===cancel[1]);
    if(!item||!['pending','active'].includes(item.status))throw Error('This request is no longer active.');
    item.status=item.status==='active'?'left':'cancelled';
    return item;
   }
   const review=route.match(/^\/managed-societies\/([^/]+)\/memberships\/([^/]+)\/review$/);
   if(review&&method==='POST'&&role==='societyManager'&&review[1]===society.id){
    const item=memberships.find(row=>row.societyId===society.id&&row.id===review[2]);
    const changes={pending:{approve:'active',reject:'rejected'},active:{remove:'removed'}};
    const status=changes[item?.status]?.[body.action];
    if(!status)throw Error('Refresh to see this request’s current status.');
    item.status=status;
    item.reviewNote=body.note||'';
    notify('membership_update',society.name,'Your membership status is now '+status+'.');
    return item;
   }
   if(route==='/managed-societies/'+society.id+'/profile'&&method==='PATCH'&&role==='societyManager'){
    society.description=body.description;
    society.contactEmail=body.contactEmail;
    return society;
   }
   const roster=route.match(/^\/events\/([^/]+)\/registrations$/);
   if(roster && method==='POST'){
    const event=events.find(row=>row.id===roster[1]);
    if(role!=='student'||!event||event.status!=='published'||event.confirmedCount>=event.capacity||
       !event.registrationOpen||Date.parse(event.startsAt)<=Date.now()||
       Date.parse(event.registrationOpensAt)>Date.now()||Date.parse(event.registrationClosesAt)<=Date.now()||registrations.some(row=>row.userId===userId&&row.eventId===event.id))throw Error('Already registered or event unavailable.');
    const row={id:id(),userId,eventId:event.id,event,status:'confirmed',studentName:profiles[role].fullName,universityEmail:profiles[role].email,confirmedAt:new Date().toISOString()};
    registrations.unshift(row);
    event.confirmedCount++;
    notify('event_registration','Registration confirmed',event.title);
    return row;
   }
   if(route.startsWith('/timetable/slots')){
    const rows=collections['/timetable/slots'];
    const keys=['term','program','semester','section'];
    const matches=(row,group)=>keys.every(k=>String(row[k])===String(group[k]));
    if(method==='GET')return rows.filter(r=>keys.every(k=>!params.has(k)||String(r[k])===params.get(k)));
    if(method!=='POST'||!['admin','staff'].includes(role))throw Error('Only staff can edit the timetable.');
    const archive=route.match(/^\/timetable\/slots\/([^/]+)\/archive$/);
    if(archive){
     const i=rows.findIndex(r=>r.id===archive[1]);
     if(i<0)throw Error('This class is no longer available.');
     return rows.splice(i,1)[0];
    }
    if(route!=='/timetable/slots'||body.startTime>=body.endTime)throw Error('End time must follow start time.');
    if(rows.some(r=>matches(r,body)&&r.dayOfWeek===body.dayOfWeek&&r.startTime<body.endTime&&body.startTime<r.endTime))
     throw Error('That section already has a class during this time.');
    const groups=collections['/timetable/groups'];
    if(!groups.some(g=>matches(g,body)))groups.push(Object.fromEntries(keys.map(k=>[k,body[k]])));
    const added={...body,id:id()};rows.push(added);return added;
   }
   const createRoutes={'/events':'/events','/announcements':'/announcements','/admin/societies':'/societies',
    '/complaints':'/me/complaints','/marketplace':'/marketplace','/lost-found-items':'/lost-found-items',
    '/admin/knowledge-sources':'/admin/knowledge-sources'};
   if(method==='POST' && createRoutes[route]){
    const now=new Date().toISOString();
    const row={id:id(),createdAt:now,publishedAt:now,status:'active',confirmedCount:0,...body,organizerId:userId,ownerId:userId};
    if(route==='/complaints')row.status='submitted';
    if(route==='/marketplace'){row.status='published';row.contactAvailable=!!body.contactConsent;}
    if(route==='/lost-found-items')row.status='open';
    if(route==='/events'){row.status='published';row.registrationOpen=true;}
    row._id=row.id;collections[createRoutes[route]].unshift(row);return row;
   }
   if(method!=='GET')throw Error('This action requires a signed-in campus account.');
   let rows=collections[route] || [];
   if(route==='/marketplace'||route==='/resources')rows=rows.filter(r=>r.status==='published');
   if(route==='/lost-found-items')rows=rows.filter(r=>r.status==='open');
   if(route==='/events'&&params.get('when')==='upcoming')rows=rows.filter(r=>Date.parse(r.endsAt)>Date.now());
   if(route==='/resources')for(const key of ['program','semester','courseCode']){
    if(params.get(key))rows=rows.filter(r=>String(r[key]).toLowerCase()===params.get(key).toLowerCase());
   }
   if(route==='/societies'&&role==='student'){
    rows=rows.map(group=>({...group,membership:memberships.find(item=>item.societyId===group.id)}));
   }
   if(route==='/me/society-memberships'&&role==='student')rows=memberships;
   if(route==='/managed-societies/'+society.id+'/memberships'&&role==='societyManager'){
    rows=memberships.filter(item=>item.societyId===society.id);
   }
   if(route==='/me/managed-societies' && role==='societyManager')rows=[society];
   if(route==='/me/organized-events')rows=events.filter(row=>row.organizerId===userId);
   if(route==='/me/event-registrations')rows=registrations.filter(row=>row.userId===userId);
   if(roster&&!events.some(e=>e.id===roster[1]&&(e.organizerId===userId||role==='admin')))throw Error('Roster restricted.');
   if(roster)rows=registrations.filter(row=>row.eventId===roster[1]);
   if(route==='/me/marketplace'||route==='/me/lost-found-items')rows=collections[route.slice(3)].filter(row=>row.ownerId===userId);
   if(route==='/finance/fees')rows=collections['/me/fees'].filter(row=>row.studentEmail===params.get('studentEmail'));
   if(route==='/staff/complaints')rows=collections['/me/complaints'];
   if(route==='/events'&&params.get('when')==='past')rows=rows.filter(row=>Date.parse(row.endsAt)<Date.now());
   for(const key of ['scope','category','societyId','status','kind']){
    if(params.get(key)&&params.get(key)!=='all')rows=rows.filter(row=>row[key]===params.get(key));
   }
   const search=params.get('q')?.toLowerCase();
   if(search)rows=rows.filter(row=>[row.title,row.name,row.venue,row.body,row.description,row.locationText,row.courseCode].some(value=>value?.toLowerCase().includes(search)));
   const page=Number(params.get('page'))||1,limit=Number(params.get('limit'))||100;
   const data=rows.slice((page-1)*limit,page*limit);
   return includeMeta?{data,meta:{page,limit,total:rows.length}}:data;
  }
  const peer=role==='student'?'faculty':'student';
  return {uid:userId,demoPeer:{label:demoRoles[peer],email:profiles[peer].email},demoRequest,getIdToken:async()=>{throw Error('File transfers require a signed-in campus account.');}};
 }
 return {profiles,visitor};
}
