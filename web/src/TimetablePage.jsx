import React,{useEffect,useState} from 'react';
import {hasRole} from './dashboard-domain.js';
import {todaySchedule} from './timetable-today.js';
import {chooseTimetableGroup,groupId,readTimetablePreference,saveTimetablePreference} from './timetable-preference.js';

import {CalendarDays,Clock3,MapPin,UserRound,Download,ChevronRight,X,Info,CalendarRange,Rows3,CalendarCheck,ChevronDown} from 'lucide-react';
import {weekLayout,dayNames as days} from './week-layout.js';
import {calendarToday,weeklyCalendarFile} from './campus-calendar.js';
import {downloadCalendarFile} from './event-calendar.js';

function ClassDetails({slot,close,archive,busy}){
 const dialog=React.useRef();
 useEffect(()=>{dialog.current.showModal();},[]);
 return <dialog ref={dialog} className="tt-pop" aria-labelledby="tt-title" onClose={close}
  onClick={e=>{if(e.target===dialog.current)dialog.current.close();}}>
  <div className={'tt-pop-body tone-'+slot.tone}>
   <div><b>{slot.courseCode}</b><button aria-label="Close class details" onClick={()=>dialog.current.close()}><X size={19}/></button></div>
   <h2 id="tt-title">{slot.courseTitle}</h2>
   <p><Clock3/>{days[slot.dayOfWeek]} · {slot.startTime}–{slot.endTime} PKT</p>
   <p><MapPin/>{slot.room||'Room to be confirmed'}</p>
   <p><UserRound/>{slot.instructorName||'Instructor to be confirmed'}</p>
   {archive&&<button type="button" className="wc-outline dangerous" disabled={busy}
    onClick={()=>archive(slot)}>Archive</button>}
  </div>
 </dialog>;
}
const dateLabel=date=>date.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
function Schedule({slots,view,now,today,archive,busy}){
 const [opened,setOpened]=useState(null);
 const layout=weekLayout(slots,now);
 const {week,hours,total,courses,first,minute}=layout;
 const range=week.filter(d=>d.number<=5||d.classes.length);
 const columns=view==='today'?week.filter(d=>d.isToday):range;
 const grid=view==='week'&&!layout.compact;
 const position=m=>(m/60-first)*100/hours.length+'%';
 function exportWeek(){
  const file=weeklyCalendarFile(calendarToday(new Date(now)),slots,[],[],{class:true},now);
  if(file)downloadCalendarFile(file);
 }
 return <>
  <div className="tt-meta">
   <div><CalendarDays size={16}/><strong>{dateLabel(week[0].date)} – {dateLabel(week[6].date)}</strong>
    <span className="tt-statline"><b>{slots.length}</b> {slots.length===1?'class':'classes'} <i aria-hidden="true"/> <b>{courses}</b> {courses===1?'course':'courses'} <i aria-hidden="true"/> <b>{Math.floor(total/60)}h{total%60?' '+total%60+'m':''}</b> scheduled</span>
   </div>
   {slots.length>0&&<button type="button" onClick={exportWeek}><Download size={15}/>Export this week</button>}
  </div>
  {view==='week'&&layout.compact&&<p className="tt-compact-note"><Info size={15}/> Showing a compact agenda so overlapping, very short or long-span classes remain readable.</p>}
  {view==='today'&&<div className="tt-today">
    <h3>Today · {days[today.day]}</h3>
    {today.current&&<p>In progress · {today.current.courseTitle} · Ends {today.current.endTime} PKT</p>}
    {today.next&&<p>Next today · {today.next.courseTitle} · {today.next.startTime} PKT · {today.next.room}</p>}
    {!today.next&&today.classes.length>0&&<p>No more classes start today.</p>}
    {!today.classes.length&&<p>No classes scheduled for this group today.</p>}
   </div>}
  <div key={view} data-view={view} className={'tt-schedule '+(grid?'is-grid':'is-list')} style={{'--days':columns.length,'--rows':hours.length}}>
   {grid&&<div className="tt-axis" aria-hidden="true"><b>PKT</b>
    <div>{hours.map(hour=><span key={hour}>{hour}</span>)}</div>
   </div>}
   {columns.map(d=><section key={d.number} className={'tt-day'+(d.isToday?' is-today':'')+(!d.classes.length?' is-empty':'')}>
    {view!=='today'&&<h3><span>{d.name.slice(0,3)}<i>{d.name.slice(3)}</i></span><b>{d.date.getUTCDate()}</b></h3>}
    <div className="tt-track">
     {d.classes.map(s=><button key={s.id} type="button" aria-haspopup="dialog" onClick={()=>setOpened(s)}
      aria-label={d.name+', '+s.startTime+'–'+s.endTime+', '+s.courseTitle+(s.room?', '+s.room:'')}
      title={s.courseCode+' · '+s.courseTitle+' · '+s.startTime+'–'+s.endTime+' · '+s.room}
      className={'tt-lesson tone-'+s.tone+(s.length<75?' short':'')+(s.length<60?' brief':'')+(today.current?.id===s.id?' active':'')}
      style={{'--at':position(s.start),'--duration':s.length/60*100/hours.length+'%'}}>
       <time>{s.startTime}–{s.endTime}</time>
       <strong>{s.courseTitle}</strong>
       {s.room&&<small><MapPin size={12}/>{s.room}</small>}
       <span>{s.courseCode} · {s.instructorName}</span>
       <ChevronRight size={16}/>
     </button>)}
     {grid&&d.isToday&&minute>=first*60&&minute<(first+hours.length)*60&&
       <span className="tt-now" aria-label="Current time" style={{top:position(minute)}}/>}
    </div>
   </section>)}
  </div>
  <p className="tt-foot"><Info size={15}/> Select a class for the room and instructor. Times are in PKT.</p>
  {opened&&<ClassDetails slot={opened} close={()=>setOpened(null)} archive={archive} busy={busy}/>}
 </>;
}

const initialForm={
 term:'Fall 2026',program:'BSE',semester:'7',section:'A',dayOfWeek:'1',
 startTime:'08:00',endTime:'09:30',courseCode:'',courseTitle:'',
 instructorName:'',room:''
};
const label=g=>g.term+' · '+g.program+' · Semester '+g.semester+' · Section '+g.section;

export default function TimetablePage({profile,call,act,busy,preferenceKey}){
 const canPublish=hasRole(profile,'admin')||hasRole(profile,'staff');
 const [groups,setGroups]=useState([]);
 const [preferred,setPreferred]=useState(()=>readTimetablePreference(preferenceKey));
 const [slotResult,setSlotResult]=useState(null);
 const [slotRevision,setSlotRevision]=useState(0);
 const [loading,setLoading]=useState(true);
 const [groupError,setGroupError]=useState('');
 const [form,setForm]=useState(initialForm);
 const [view,setView]=useState('week');
 const [now,setNow]=useState(Date.now);
 const chosen=chooseTimetableGroup(groups,preferred);
 const selected=chosen?groupId(chosen):'';
 const slotKey=JSON.stringify([selected,slotRevision]);
 const slots=slotResult?.key===slotKey?slotResult.rows:[];
 const slotsLoading=Boolean(chosen)&&slotResult?.key!==slotKey;
 const error=groupError||(slotResult?.key===slotKey?slotResult.error:'');
 const today=todaySchedule(slots,now);


 useEffect(()=>{
  const update=()=>setNow(Date.now());
  const timer=setInterval(update,15000);
  document.addEventListener('visibilitychange',update);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);};
 },[]);


 async function loadGroups(isCurrent=()=>true){
  setLoading(true);
  try{
   const found=await call('/timetable/groups');
   if(isCurrent()){
    setGroups(Array.isArray(found)?found:[]);
    setGroupError('');
   }
  }catch(e){if(isCurrent())setGroupError(e.message||'Unable to load official timetables.');}
  finally{if(isCurrent())setLoading(false);}
 }
 useEffect(()=>{
  let live=true;
  loadGroups(()=>live);
  return()=>{live=false;};
 },[]);

 useEffect(()=>{
  if(!chosen)return;
  let live=true;
  const query=new URLSearchParams({
   term:chosen.term,program:chosen.program,
   semester:String(chosen.semester),section:chosen.section
  });
  call('/timetable/slots?'+query.toString())
   .then(rows=>{if(live)setSlotResult({key:slotKey,rows:Array.isArray(rows)?rows:[],error:''});})
   .catch(e=>{if(live)setSlotResult({key:slotKey,rows:[],error:e.message||'Unable to load timetable classes.'});});
  return()=>{live=false;};
 },[slotKey]);

 function selectGroup(id){
  const group=groups.find(item=>groupId(item)===id);
  if(!group)return;
  setPreferred(id);
  setSlotRevision(n=>n+1);
  saveTimetablePreference(preferenceKey,group);
 }

 async function reloadSchedule(){
  await loadGroups();
  setSlotRevision(n=>n+1);
 }
 const set=(field,value)=>setForm(previous=>({...previous,[field]:value}));
 async function publish(event){
  event.preventDefault();
  const payload={...form,semester:Number(form.semester),dayOfWeek:Number(form.dayOfWeek)};
  const saved=await act(()=>call('/timetable/slots',{method:'POST',body:payload}),
    'Timetable class published for this section.');
  if(saved)await reloadSchedule();
 }
 async function archive(slot){
  if(!window.confirm('Archive this published class? Students will no longer see it.'))return;
  const saved=await act(()=>call('/timetable/slots/'+slot.id+'/archive',
    {method:'POST',body:{}}),'Class archived.');
  if(saved)await reloadSchedule();
 }
 return <div className="tt-page">
  <div className="tt-bar">
   <div><span className="tt-eyebrow">ACADEMICS / SCHEDULE</span><h2>Class timetable</h2><p className="tt-subtitle">Your week, at a glance.</p></div>
   {groups.length>0&&<div className="tt-options">
    <label><select aria-label="Available class group" value={selected} onChange={e=>selectGroup(e.target.value)}>
      {groups.map(g=><option key={groupId(g)} value={groupId(g)}>{label(g)}</option>)}
     </select><ChevronDown size={15}/></label>
    <div role="group" aria-label="Timetable view">
     {[['week','Full week',CalendarRange],['today','Today',CalendarCheck],['list','List',Rows3]].map(([mode,name,Icon])=>
      <button type="button" key={mode} aria-pressed={view===mode} onClick={()=>{setNow(Date.now());setView(mode);}}><Icon size={15}/>{name}</button>)}
    </div>
   </div>}
  </div>
  {preferenceKey&&chosen&&preferred!==selected&&groups.length>1&&
    <button type="button" className="wc-outline" onClick={()=>selectGroup(selected)}>Use this group on my dashboard</button>}
  {loading||slotsLoading?<p role="status">Loading classes…</p>:error?
   <p role="alert" className="wc-timetable-error">{error} <button className="wc-outline" onClick={reloadSchedule}>Try again</button></p>:
   !groups.length?<div className="wc-empty"><h3>No timetable published yet</h3><p>Check again once your section has a timetable.</p></div>:
   !slots.length&&view!=='today'?<div className="wc-empty"><h3>No classes for this group</h3></div>:
   <Schedule slots={slots} view={view} now={now} today={today} archive={canPublish?archive:null} busy={busy}/>}
  {canPublish&&<section className="wc-panel">
   <div className="wc-head"><div><span className="wc-kicker">ACADEMIC OFFICE ONLY</span>
    <h2>Publish a class</h2>
    <p>Only authenticated Admin or Staff roles can publish. Overlapping classes for the same section are blocked by the database.</p>
   </div></div>
   <form className="wc-form" onSubmit={publish}>
    <div className="wc-form-pair">
     <label>Academic term<input required maxLength={40} value={form.term}
      onChange={e=>set('term',e.target.value)} placeholder="Fall 2026"/></label>
     <label>Program<input required maxLength={24} value={form.program}
      onChange={e=>set('program',e.target.value)} placeholder="BSE"/></label>
     <label>Semester<input required type="number" min="1" max="12"
      value={form.semester} onChange={e=>set('semester',e.target.value)}/></label>
     <label>Section<input required maxLength={12} value={form.section}
      onChange={e=>set('section',e.target.value)}/></label>
     <label>Day<select value={form.dayOfWeek} onChange={e=>set('dayOfWeek',e.target.value)}>
      {days.slice(1).map((d,i)=><option value={String(i+1)} key={d}>{d}</option>)}
     </select></label>
     <label>Course code<input required maxLength={24} value={form.courseCode}
      onChange={e=>set('courseCode',e.target.value)} placeholder="CSC494"/></label>
     <label>Start time<input required type="time" step="900"
      value={form.startTime} onChange={e=>set('startTime',e.target.value)}/></label>
     <label>End time<input required type="time" step="900"
      value={form.endTime} onChange={e=>set('endTime',e.target.value)}/></label>
    </div>
    <label>Course title<input required maxLength={160} value={form.courseTitle}
     onChange={e=>set('courseTitle',e.target.value)}
     placeholder="Software Project Management"/></label>
    <div className="wc-form-pair">
     <label>Instructor<input required maxLength={120} value={form.instructorName}
      onChange={e=>set('instructorName',e.target.value)}/></label>
     <label>Classroom<input required maxLength={80} value={form.room}
      onChange={e=>set('room',e.target.value)}/></label>
    </div>
    <button disabled={busy} className="wc-primary" type="submit">
     {busy?'Publishing…':'Publish official class'}
    </button>
   </form>
  </section>}
 </div>;
}
