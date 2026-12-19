import {campusTime} from './timetable-today.js';
import {calendarDates,calendarToday} from './campus-calendar.js';
const minutes=text=>Number(text.slice(0,2))*60+Number(text.slice(3,5));
const pad=n=>String(n).padStart(2,'0');
export const dayNames=['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export function weekLayout(slots,now){
 const {day,minute}=campusTime(now);
 const dates=calendarDates('week',calendarToday(new Date(now)));
 const week=dayNames.slice(1).map((name,i)=>({
  name,number:i+1,date:new Date(dates[i]+'T00:00:00Z'),isToday:day===i+1,
  classes:slots.filter(s=>s.dayOfWeek===i+1).sort((a,b)=>a.startTime.localeCompare(b.startTime))
 }));
 const codes=[...new Set(slots.map(s=>s.courseCode))].sort();
 let lo=1440,hi=0,total=0,compact=false;
 for(const column of week){
  let end=0;
  column.classes=column.classes.map(slot=>{
   const start=minutes(slot.startTime),finish=minutes(slot.endTime),length=finish-start;
   if(start<end||length<45)compact=true;
   lo=Math.min(lo,start);hi=Math.max(hi,finish);total+=length;end=finish;
   return {...slot,start,length,tone:codes.indexOf(slot.courseCode)%6};
  });
 }
 const first=slots.length?Math.floor(lo/60):0,last=Math.ceil(hi/60);
 const hours=Array.from({length:last-first},(_,i)=>pad(i+first)+':00');
 return {week,first,hours,total,courses:codes.length,minute,compact:compact||hours.length>12};
}
