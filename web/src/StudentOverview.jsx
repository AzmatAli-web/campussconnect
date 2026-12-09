import React,{useEffect,useState} from 'react';
import {todaySchedule} from './timetable-today.js';
import {chooseTimetableGroup,readTimetablePreference} from './timetable-preference.js';
import './student-overview.css';

const campusDate = new Intl.DateTimeFormat('en-GB', {
 weekday:'long', day:'numeric', month:'long', timeZone:'Asia/Karachi',
});

export default function StudentOverview({choose,call,preferenceKey,headingRef}){
 const [now,setNow]=useState(()=>Date.now());
 const [schedule,setSchedule]=useState({loading:true,group:null,slots:[],error:''});
 const [reload,setReload]=useState(0);
 useEffect(()=>{
  const refresh=()=>setNow(Date.now());
  const changed=event=>{
   if(event.key===null||event.key===preferenceKey)setReload(n=>n+1);
  };
  const tick=window.setInterval(()=>setNow(Date.now()),30_000);
  window.addEventListener('focus',refresh);
  window.addEventListener('storage',changed);
  return()=>{window.clearInterval(tick);window.removeEventListener('focus',refresh);window.removeEventListener('storage',changed);};
 },[preferenceKey]);
 useEffect(()=>{
  let active=true;
  setSchedule({loading:true,group:null,slots:[],error:''});
  (async()=>{
   try{
    const groups=await call('/timetable/groups');
    if(!active)return;
    if(!Array.isArray(groups))throw Error('Invalid timetable response');
    const group=chooseTimetableGroup(groups,readTimetablePreference(preferenceKey));
    if(!group){setSchedule({loading:false,group:null,slots:[],error:''});return;}
    const params=new URLSearchParams({term:group.term,program:group.program,semester:String(group.semester),section:group.section});
    const slots=await call('/timetable/slots?'+params.toString());
    if(!active)return;
    if(!Array.isArray(slots))throw Error('Invalid class schedule response');
    setSchedule({loading:false,group,slots,error:''});
   }catch(error){
    if(active)setSchedule({loading:false,group:null,slots:[],error:error.message||'Unable to load timetable'});
   }
  })();
  return()=>{active=false;};
 },[call,preferenceKey,reload]);
 const timed=todaySchedule(schedule.slots,now);
 const todayClasses=schedule.slots.filter(item=>item.dayOfWeek===timed.day).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const groupLabel=schedule.group?[schedule.group.program,'semester '+schedule.group.semester,'section '+schedule.group.section].join(', '):'Published academic schedule';
 return <div className="daybook">
  <header className="daybook-brief">
   <time>{campusDate.format(now)}</time>
   <h1 tabIndex={-1} ref={headingRef}>Your campus day</h1>
   <p>{schedule.group && !schedule.loading
    ? todayClasses.length+' '+(todayClasses.length===1?'class':'classes')+' today at COMSATS Abbottabad.'
    : 'COMSATS Abbottabad'}</p>
  </header>
  <section className="daybook-timetable" aria-labelledby="daybook-classes">
   <div className="wc-head"><div><h2 id="daybook-classes">Today’s timetable</h2>
    <p>{groupLabel} · Pakistan time</p></div>
    <button className="wc-link" type="button" onClick={()=>choose('timetable')}>Full timetable</button>
   </div>
   {schedule.loading?<p role="status">Loading today’s timetable…</p>:schedule.error?
    <div role="alert"><p>Timetable unavailable: {schedule.error}</p><button type="button" className="wc-link" onClick={()=>setReload(n=>n+1)}>Retry timetable</button></div>:!schedule.group?
    <p>No timetable published yet.</p>:todayClasses.length===0?<p>No classes scheduled for this group today.</p>:
    <ul>{todayClasses.map(slot=><li key={slot.id}>
     <time>{slot.startTime}</time>
     <div><strong>{slot.courseTitle}</strong><small>{slot.room} · Ends {slot.endTime}</small>
      {timed.current?.id===slot.id&&<span className="wc-tag good">In progress</span>}
      {timed.next?.id===slot.id&&<span className="wc-tag blue">Up next</span>}
     </div>
    </li>)}</ul>}
  </section>
  <button className="daybook-calendar" type="button" onClick={()=>choose('calendar')}>Open calendar</button>
 </div>;
}
