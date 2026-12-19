import test from 'node:test';
import assert from 'node:assert/strict';
import {weekLayout} from '../src/week-layout.js';
import {createDemoCampus} from '../src/demo-campus.js';
const now=Date.parse('2026-12-31T19:01:00Z');
const slot=(dayOfWeek,startTime,endTime,courseCode='CSC')=>({dayOfWeek,startTime,endTime,courseCode});

test('the local week crosses New Year at midnight in Pakistan',()=>{
 const {week,minute}=weekLayout([],now);
 assert.equal(minute,1);
 assert.equal(week[0].date.toISOString().slice(0,10),'2026-12-28');
 assert.equal(week[6].date.toISOString().slice(0,10),'2027-01-03');
 assert.equal(week.find(d=>d.isToday).name,'Friday');
});
test('weekly timetable sorts a partial hour and reuses the course colour on Sunday',()=>{
 const slots=[slot(1,'11:00','12:15','ENG'),slot(1,'08:30','10:00'),slot(7,'09:00','10:00')];
 const {week,hours,compact,courses,total}=weekLayout(slots,now);
 assert.deepEqual(hours,['08:00','09:00','10:00','11:00','12:00']);
 assert.equal(week[0].classes[0].tone,week[6].classes[0].tone);
 assert.equal(week[0].classes[0].start,510);
 assert.equal(courses,2);
 assert.equal(total,225);
 assert.equal(compact,false);
 assert.equal(slots[0].courseCode,'ENG');
});
test('short, overlapping or very widely separated classes stay readable as a list',()=>{
 const one=slot(2,'08:00','09:00');
 assert.equal(weekLayout([one,slot(2,'09:00','10:00')],now).compact,false);
 for(const second of [slot(2,'08:45','09:30'),slot(3,'13:00','13:20'),slot(4,'21:00','22:00')])
  assert.equal(weekLayout([one,second],now).compact,true);
});
test('demo visitors can explore a populated week but only staff and admins can change classes',async()=>{
 const {visitor}=createDemoCampus();
 const student=visitor('student').demoRequest,staff=visitor('staff').demoRequest,admin=visitor('admin').demoRequest;
 const endpoint='/timetable/slots';
 const rows=await student(endpoint);
 assert.ok(new Set(rows.map(s=>s.dayOfWeek)).size>=5);
 const {id,...existing}=rows[0];
 const post=body=>({method:'POST',body});
 await assert.rejects(student(endpoint,post(existing)),/Only staff/);
 await assert.rejects(staff(endpoint,post(existing)),/already has a class/);
 const created=await staff(endpoint,post({...existing,section:'Z'}));
 assert.deepEqual(await student(endpoint+'?section=Z'),[created]);
 const archive=endpoint+'/'+created.id+'/archive';
 await assert.rejects(student(archive,post({})),/Only staff/);
 await admin(archive,post({}));
 assert.deepEqual(await student(endpoint+'?section=Z'),[]);
 assert.equal((await student(endpoint))[0].id,id);
});
