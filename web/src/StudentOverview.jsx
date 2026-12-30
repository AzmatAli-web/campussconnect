import CampusScene from './CampusScene.jsx';
import DeadlineDialog from './DeadlineDialog.jsx';
import React,{useEffect,useState} from 'react';
import {ArrowRight, CalendarDays, Clock3, ListChecks, Target, CalendarRange, MapPin, Megaphone, Check, Sparkles} from 'lucide-react';
import {readAssignments,writeAssignments,sortAssignments,countdownLabel,todayAtCampus} from './assignment-planner.js';
import {todaySchedule} from './timetable-today.js';
import {goalComplete,goalsKey,readGoals,thisCampusWeek,weekProgress} from './weekly-goals.js';
import {groupId,readTimetablePreference,saveTimetablePreference} from './timetable-preference.js';
import './student-overview.css';

const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Karachi',weekday:'long',month:'long',day:'numeric',year:'numeric'});
const shortDate=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short'});
function Panel({title,label,action,onClick,children}){
 return <section className="cc-panel" aria-label={label||title}>
  <div className="cc-panel-head"><h2>{title}</h2>
   <button onClick={onClick}>{action}<ArrowRight size={15}/></button>
  </div>
  {children}
 </section>;
}
function Shortcut({icon:Icon,tone,title,detail,onClick}){
 return <button className="cc-shortcut" onClick={onClick}>
  <span className={'cc-icon '+tone}><Icon size={22}/></span>
  <span><strong>{title}</strong><small>{detail}</small></span>
 </button>;
}
export default function StudentOverview({data,profile,choose,call,assignmentKey,preferenceKey,user,askAI}){
 const [added,setAdded]=useState('');
 const [recentlyDone,setRecentlyDone]=useState(null);
 const [selection,setSelection]=useState(()=>readTimetablePreference(preferenceKey));
 const [groups,setGroups]=useState([]);
 const [saveError,setSaveError]=useState(false);
 const [assignments,setAssignments]=useState(()=>readAssignments(assignmentKey));
 const [goals,setGoals]=useState(()=>readGoals(goalsKey(assignmentKey)));
 const [now,setNow]=useState(()=>Date.now());
 const [schedule,setSchedule]=useState({loading:true,group:null,slots:[],error:''});
 const [reload,setReload]=useState(0);
 useEffect(()=>{
  const refresh=()=>{setAssignments(readAssignments(assignmentKey));setGoals(readGoals(goalsKey(assignmentKey)));setNow(Date.now());};
  const changed=event=>{
   if(event.key===null||event.key===assignmentKey||event.key===goalsKey(assignmentKey))refresh();
   if(event.key===null||event.key===preferenceKey)setSelection(readTimetablePreference(preferenceKey));
  };
  const tick=window.setInterval(()=>setNow(Date.now()),30_000);
  window.addEventListener('focus',refresh);
  window.addEventListener('storage',changed);
  return()=>{window.clearInterval(tick);window.removeEventListener('focus',refresh);window.removeEventListener('storage',changed);};
 },[assignmentKey,preferenceKey]);
 useEffect(()=>{
  let active=true;
  setSchedule({loading:true,group:null,slots:[],error:''});
  (async()=>{
   try{
    const groups=await call('/timetable/groups');
    if(!active)return;
    if(!Array.isArray(groups))throw Error('Invalid timetable response');
    setGroups(groups);
    const group=groups.length===1?groups[0]:groups.find(item=>groupId(item)===selection);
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
 },[call,selection,reload]);
 const today=todayAtCampus(new Date(now));
 const deadlines=sortAssignments(assignments.filter(item=>!item.done)).slice(0,4);
 const week=thisCampusWeek(new Date(now));
 const study=weekProgress(goals,assignments,week);
 const remaining=goals.filter(goal=>goal.week===week&&!goalComplete(goal,assignments));
 const timed=todaySchedule(schedule.slots,now);
 const todayClasses=schedule.slots.filter(item=>item.dayOfWeek===timed.day).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const events=(data.events||[]).filter(event=>Date.parse(event.startsAt)>now)
  .sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
 const firstName=profile.fullName?.trim().split(/\s+/)[0];
 const open=assignments.filter(item=>!item.done).length;
 const nextClass=timed.current||timed.next;
 const summary=nextClass?(timed.current?'In class now · ':'Next at '+nextClass.startTime+' · ')+nextClass.courseTitle+' · '+nextClass.room:
  deadlines.length?deadlines[0].title+' · '+countdownLabel(deadlines[0],today):
  remaining.length?'Next goal · '+remaining[0].title:'Your tracked deadlines are clear.';
 const go=tab=>()=>choose(tab);
 function finish(id,done=true){
  const rows=readAssignments(assignmentKey).map(item=>item.id===id?{...item,done}:item);
  const saved=writeAssignments(assignmentKey,rows);
  setSaveError(!saved);
  if(saved){
   setAssignments(rows);
   setRecentlyDone(done?rows.find(item=>item.id===id):null);
  }
 }
 return <div className="cc-home campus-enter">
  <section className="cc-welcome"><CampusScene now={now}/>
   <div><div className="cc-welcome-kicker"><span className="cc-eyebrow">STUDENT WORKSPACE</span><span><CalendarDays size={14}/>{dateFormat.format(now)}</span></div>
    <h2>Welcome back{firstName?', '+firstName:''}!</h2>
    <p className="cc-priority"><span className="cc-priority-dot" aria-hidden="true"/>{summary}</p>
    <div className="cc-today-actions">
     <button onClick={go('calendar')}>View calendar <ArrowRight size={17}/></button>
     <DeadlineDialog storageKey={assignmentKey} onSave={(rows,title)=>{setAdded(title);setAssignments(rows);setSaveError(false);}}/>
    </div>
   </div>
  </section>
  {added&&<div className="cc-saved" role="status"><Check size={16}/>Saved {added} in Assignment Tracker
    <button onClick={()=>setAdded('')}>Dismiss</button></div>}
  <div className="cc-shortcuts" role="group" aria-label="Quick links">
   <Shortcut icon={Clock3} tone="violet" title="Timetable" onClick={go('timetable')}
    detail={schedule.loading?'Loading…':schedule.error?'Check schedule':!schedule.group?(groups.length?'Choose your section':'No timetable'):todayClasses.length===1?'1 class today':todayClasses.length+' classes today'}/>
   <Shortcut icon={ListChecks} tone="orange" title="Assignments" detail={open+' pending'} onClick={go('assignments')}/>
   <Shortcut icon={Target} tone="mint" title="Study planner" detail={study.total?study.percent+'% of goals met':'Set a weekly goal'} onClick={go('study')}/>
   <Shortcut icon={CalendarRange} tone="blue" title="Campus events" detail={events.length+' upcoming'} onClick={go('events')}/>
  </div>
  <div className="cc-home-grid">
   <Panel title="Today’s classes" label="Today's classes" action="Full timetable" onClick={go('timetable')}>
    {groups.length>1&&<label className="cc-group">Class group
     <select value={groups.some(g=>groupId(g)===selection)?selection:''} onChange={event=>{
      const group=groups.find(g=>groupId(g)===event.target.value);
      if(!group)return;
      saveTimetablePreference(preferenceKey,group);
      setSelection(groupId(group));
     }}>
      <option value="" disabled>Choose your section</option>
      {groups.map(g=><option key={groupId(g)} value={groupId(g)}>{g.term} · {g.program} · Semester {g.semester} · {g.section}</option>)}
     </select>
    </label>}
    {groups.length===1&&<small>{groups[0].term} · {groups[0].program} · Semester {groups[0].semester} · Section {groups[0].section}</small>}
    {schedule.loading?<p role="status">Loading today's timetable…</p>:schedule.error?
     <div role="alert"><p>Couldn’t load your timetable.</p><button onClick={()=>setReload(n=>n+1)}>Retry timetable</button></div>:
     groups.length>1&&!schedule.group?<p>Select your class group to see today’s schedule.</p>:!schedule.group?
     <p>No timetable published yet.</p>:!todayClasses.length?<p>No classes scheduled today for {schedule.group.program}, section {schedule.group.section}.</p>:
     todayClasses.map((slot,i)=><div key={slot.id} className="cc-row cc-class">
      <div className="cc-time"><strong>{slot.startTime}</strong><small>{slot.endTime}</small></div>
      <i className={['violet','mint','orange'][i%3]}/>
      <div className="cc-detail"><strong>{slot.courseTitle}</strong>
       <small><MapPin size={13}/>{slot.room} · {slot.courseCode}</small></div>
      {timed.current?.id===slot.id?<span className="cc-pill mint">In progress</span>:
       timed.next?.id===slot.id&&<span className="cc-pill violet">Up next</span>}
     </div>)}
   </Panel>
   <Panel title="Upcoming deadlines" label="Personal assignment deadlines" action="All assignments" onClick={go('assignments')}>
    {recentlyDone&&assignments.some(item=>item.id===recentlyDone.id&&item.done)&&
     <div className="cc-undo" role="status"><span>Completed {recentlyDone.title}</span>
      <button onClick={()=>finish(recentlyDone.id,false)}>Undo</button>
     </div>}
    {saveError&&<p role="alert">Couldn’t save your change in this browser.</p>}
    {!deadlines.length?<p>You’re all caught up. Add your next deadline in Assignment Tracker.</p>:
     deadlines.map(item=><div className="cc-row" key={item.id}>
      <button className="cc-tick" aria-label={'Complete '+item.title} onClick={()=>finish(item.id)}><Check size={14}/></button>
      <div className="cc-detail"><strong>{item.title}</strong><small>{item.course||item.priority+' priority'}</small></div>
      <span className={'cc-pill '+(item.due<=today?'rose':item.priority==='high'?'orange':'violet')}>{countdownLabel(item,today)}</span>
     </div>)}
   </Panel>
   <Panel title="Announcements" action="View all" onClick={go('announcements')}>
    {!(data.announcements||[]).length&&<p>No announcements yet.</p>}
    {data.announcements?.slice(0,3).map(note=><div className="cc-row" key={note.id}>
     <span className="cc-icon violet"><Megaphone size={18}/></span>
     <div className="cc-detail"><strong>{note.title}</strong><small>{note.body}</small></div>
     {Number.isFinite(Date.parse(note.publishedAt))&&<small>{shortDate.format(new Date(note.publishedAt))}</small>}
    </div>)}
   </Panel>
   <Panel title="Campus events" action="Explore events" onClick={go('events')}>
    {!events.length&&<p>No upcoming events yet.</p>}
    {events.slice(0,3).map(event=><div className="cc-row" key={event.id}>
     <span className="cc-icon orange cc-date-tab">{shortDate.format(new Date(event.startsAt)).split(' ').map((v,i)=><span key={i}>{v}</span>)}</span>
     <div className="cc-detail"><strong>{event.title}</strong><small>{event.venue}</small></div>
     {data.registrations?.some(r=>r.eventId===event.id&&r.status==='confirmed')&&<span className="cc-pill mint">Registered</span>}
    </div>)}
   </Panel>
   <Panel title="Study progress" label="Weekly study progress" action="Open study planner" onClick={go('study')}>
    <p>{study.completed} of {study.total} weekly goals completed · {study.percent}%</p>
    <progress aria-label="Weekly goals completed" value={study.percent} max="100"/>
    {remaining.length>0?<ul className="cc-next-goals">{remaining.map(goal=><li key={goal.id}>{goal.title}</li>)}</ul>:
     <p>{study.total?'You’ve finished this week’s goals.':'Add a goal in the study planner to get started.'}</p>}
   </Panel>
   <section className="cc-panel cc-coach">
    <span className="cc-icon violet"><Sparkles size={22}/></span>
    <h2>Plan a study session</h2>
    <p>Start with a draft based on your workload. Review it before sending to Gemini.</p>
    <button onClick={()=>askAI('Help me plan a 45-minute study session. I have '+open+' open assignment'+(open===1?'':'s')+' and '+remaining.length+' remaining study goal'+(remaining.length===1?'':'s')+' this week.'+
     (deadlines.length?' My nearest assignment is marked “'+countdownLabel(deadlines[0],today)+'”.':'')+' Split the 45 minutes into timed steps including a break and self-check. Focus on the work itself. Keep it under 110 words.')}>
     Draft my plan <ArrowRight size={16}/></button>
   </section>
  </div>
  {user?.demoRequest&&<small>Demo workspace · The people and campus records shown here are fictional.</small>}
 </div>;
}
