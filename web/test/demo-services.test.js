import test from 'node:test';
import assert from 'node:assert/strict';
import {createDemoCampus,prepareDemoPlanner} from '../src/demo-campus.js';
import {pageFromHash,searchPages} from '../src/navigation.js';
import {navigationFor} from '../src/dashboard-domain.js';

function setup(){
 const campus=createDemoCampus();
 const roles=Object.fromEntries(Object.keys(campus.profiles).map(role=>[role,campus.visitor(role).demoRequest]));
 return {...roles,nav:navigationFor(campus.profiles.student)};
}
const post=body=>({method:'POST',body});
const patch=body=>({method:'PATCH',body});

test('routes and search stay inside the active role menu',()=>{
 const {nav}=setup();
 assert.equal(pageFromHash('#admin',nav),'overview');
 assert.equal(pageFromHash('#calendar',nav),'calendar');
 assert.equal(searchPages(nav,'tickets')[0].id,'registrations');
 assert.equal(searchPages(nav,'homework')[0].id,'assignments');
 assert.equal(searchPages(nav,'administration').length,0);
});
test('event code requires a matching organizer and event and can only be used once',async()=>{
 const {student,faculty,societyManager}=setup();
 const [event,other]=await student('/events');
 const registration=await student('/events/'+event.id+'/registrations',post({}));
 assert.ok(Date.parse(registration.confirmedAt));
 const {sampleCode:code}=await student('/me/event-registrations/'+registration.id+'/ticket',post({}));
 const checkIn='/events/'+event.id+'/check-in';
 await assert.rejects(faculty(checkIn,post({code})));
 await assert.rejects(societyManager('/events/'+other.id+'/check-in',post({code})));
 assert.equal((await societyManager(checkIn,post({code}))).checkedIn,1);
 await assert.rejects(societyManager(checkIn,post({code})));
 assert.equal((await societyManager('/events/'+event.id+'/attendance')).attendancePercent,100);
 assert.ok((await student('/me/event-registrations'))[0].checkedInAt);
});
test('demo merchandise respects contact consent, ownership and moderation',async()=>{
 const {student,admin}=setup();
 const item=await student('/marketplace',post({title:'Lecture notes',pricePkr:0,contactConsent:false}));
 const path='/marketplace/'+item.id;
 await assert.rejects(admin(path+'/contact'));
 await student(path,patch({...item,contactConsent:true}));
 assert.equal((await admin(path+'/contact')).email,'student@example.test');
 await assert.rejects(admin(path+'/status',post({status:'sold'})));
 await student(path+'/status',post({status:'sold'}));
 assert.ok(!(await student('/marketplace')).some(i=>i.id===item.id));
 const [other]=await student('/marketplace');
 await student('/marketplace/'+other.id+'/reports',post({reason:'spam'}));
 const [report]=await admin('/admin/marketplace/reports?status=open');
 await admin('/admin/marketplace/reports/'+report.id+'/resolve',post({action:'archive'}));
 assert.ok(!(await student('/marketplace')).some(i=>i.id===other.id));
});
test('lost and found matches related sample items and removes closed reports from search',async()=>{
 const {student}=setup();
 const row=await student('/lost-found-items',post({kind:'lost',category:'other',title:'Water bottle',locationText:'Auditorium'}));
 const matches=await student('/me/lost-found-items/'+row.id+'/matches');
 assert.equal(matches[0].item.title,'Blue water bottle');
 assert.ok(matches[0].reasons.includes('Similar title'));
 await student('/lost-found-items/'+row.id,patch({status:'resolved'}));
 assert.equal((await student('/lost-found-items?kind=lost&q=water')).length,0);
 assert.equal((await student('/me/lost-found-items'))[0].status,'resolved');
});
test('demo payment records are separate from live transactions and reject duplicate receipts',async()=>{
 const {financeOfficer,student}=setup();
 const [bill]=await financeOfficer('/finance/fees?studentEmail=student@example.test');
 const path='/finance/fees/'+bill.id+'/payments',amount=post({amountPkr:100,receiptRef:'TEST-1'});
 await assert.rejects(student(path,amount));
 await financeOfficer(path,amount);
 await assert.rejects(financeOfficer(path,amount));
 assert.equal((await student('/me/fees'))[0].outstandingPkr,400);
 assert.equal((await student('/me/fees/'+bill.id+'/payments')).length,1);
 assert.equal((await setup().student('/me/fees'))[0].outstandingPkr,500);
});
test('saved sample notes honor course filters and faculty archive',async()=>{
 const {student,faculty}=setup();
 const [note]=await student('/resources?courseCode=csc303');
 assert.match(note.sample,/JOIN/);
 const saved='/me/saved-resources?ids='+note.id;
 assert.equal((await student(saved)).length,1);
 await faculty('/resources/'+note.id+'/archive',post({}));
 assert.equal((await student(saved)).length,0);
});

test('returning visitors see current sample dates, while added and edited assignments stay put',()=>{
 const {profiles}=createDemoCampus();
 const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 const visit=day=>prepareDemoPlanner(profiles.student,Date.parse(day+'T12:00:00Z'),storage);
 visit('2026-12-12');
 const [tasks,goals]=db.keys();
 const sample=JSON.parse(db.get(tasks));
 const personal={...sample[0],id:crypto.randomUUID(),title:'Personal entry'};
 db.set(tasks,JSON.stringify([...sample,personal]));
 visit('2026-12-18');
 const fresh=JSON.parse(db.get(tasks));
 assert.equal(fresh[0].due,'2026-12-19');
 assert.equal(fresh[0].id,sample[0].id);
 assert.deepEqual(fresh[3],personal);
 assert.equal(JSON.parse(db.get(goals))[0].week,'2026-12-14');
 fresh[1].due='2027-02-03';
 db.set(tasks,JSON.stringify(fresh));
 visit('2027-01-09');
 assert.deepEqual(JSON.parse(db.get(tasks)),fresh);
});
test('resource links saved in one demo tab still refer to the same notes after reload',async()=>{
 const [note]=await setup().student('/resources');
 const [restored]=await setup().student('/me/saved-resources?ids='+note.id);
 assert.equal(restored.title,note.title);
});

test('demo conversations require acceptance and isolate each thread, role and browser',async()=>{
 const {student,faculty,admin}=setup();
 const thread=await student('/conversations',post({email:'faculty@example.test'}));
 const path='/conversations/'+thread.id;
 assert.equal(thread.status,'pending');
 assert.equal((await faculty(path)).incoming,true);
 await assert.rejects(student(path,patch({status:'accepted'})));
 await assert.rejects(student(path+'/messages',post({body:'Too early'})));
 await assert.rejects(admin(path));
 await assert.rejects(setup().student(path));
 await faculty(path,patch({status:'accepted'}));
 const message=post({body:'Review SQL joins',clientId:'one'});
 const sent=await student(path+'/messages',message);
 await student(path+'/messages',message);
 assert.equal((await faculty(path)).unread,1);
 const received=await faculty(path+'/messages');
 assert.equal(received.length,1);
 assert.equal(received[0].mine,false);
 assert.equal(received[0].body,'Review SQL joins');
 await faculty(path+'/read',patch({ids:[sent.id]}));
 assert.equal((await faculty(path)).unread,0);
 const help=(await student('/conversations')).find(t=>t.name==='Campus help desk');
 assert.ok((await student('/conversations/'+help.id+'/messages')).every(m=>m.body!=='Review SQL joins'));
 await student(path+'/block',patch({blocked:true}));
 await faculty(path+'/block',patch({blocked:false}));
 assert.ok((await faculty(path)).paused);
 await assert.rejects(faculty(path+'/messages',post({body:'Blocked'})));
 await student(path+'/block',patch({blocked:false}));
 await faculty(path+'/messages',post({body:'Start with INNER JOIN.'}));
 assert.equal((await student(path+'/messages'))[0].body,'Start with INNER JOIN.');
});
