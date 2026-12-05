import React, {useState} from 'react';
import {CampusMark} from './CampusBrand.jsx';
import {applyDemoAction, createInitialLab, eventSeats, registrantsForViewer} from './test-lab-domain.js';
import './portfolio-demo.css';

const roles = [
  {id: 'demo-student-1', label: 'Student', task: 'Browse campus events and reserve a seat.'},
  {id: 'demo-manager', label: 'Society Manager', task: 'Publish a Computing Society event and check its roster.'},
  {id: 'demo-faculty', label: 'Faculty', task: 'Publish an announcement for students.'}
];

function freshDemo() {
  const approved = applyDemoAction(createInitialLab(), 'demo-admin', 'approveFaculty').next;
  return applyDemoAction(approved, 'demo-admin', 'assignManager').next;
}

export default function PortfolioDemo() {
  const [data, setData] = useState(freshDemo);
  const [role, setRole] = useState(null);
  const [notice, setNotice] = useState('');
  function choose(next) {
    setNotice('');
    setRole(next);
  }
  function act(type, payload) {
    const result = applyDemoAction(data, role.id, type, payload);
    if (result.ok) setData(result.next);
    setNotice(result.message);
    return result.ok;
  }
  function publish(event, type) {
    event.preventDefault();
    const form = event.currentTarget;
    if (act(type, Object.fromEntries(new FormData(form)))) form.reset();
  }
  return <main className="portfolio-demo">
    <header><div><CampusMark/><strong>CampusConnect</strong></div><a href="./">Campus sign-in</a></header>
    <section className="demo-heading">
      <p>Portfolio demo</p><h1>{role ? role.label + ' workspace' : 'Choose a campus role'}</h1>
      <p>Explore fictional campus data. Changes stay in this tab until you refresh or reset.</p>
    </section>
    {role ? <>
      <nav aria-label="Demo controls"><button onClick={()=>choose(null)}>Switch role</button>
        <button onClick={()=>{setData(freshDemo());choose(null);setNotice('Demo reset. Choose a role to start again.');}}>Reset demo</button></nav>
    </> : <div className="demo-roles campus-enter">{roles.map(item=><button key={item.id} onClick={()=>choose(item)}>
      <strong>{item.label}</strong><span>{item.task}</span></button>)}</div>}
    <p role="status">{notice}</p>
    {role && <div className="demo-grid campus-enter" key={role.id}>
      {role.id==='demo-manager' && <section><h2>Publish a society event</h2>
        <form onSubmit={e=>publish(e,'createEvent')}>
          <label>Event title<input required minLength={3} name="title"/></label>
          <label>Venue<input required minLength={2} name="venue"/></label>
          <label>Capacity<input required type="number" min="1" max="1000" defaultValue="10" name="capacity"/></label>
          <button>Publish event</button>
        </form></section>}
      {role.id==='demo-faculty' && <section><h2>Publish a campus announcement</h2>
        <form onSubmit={e=>publish(e,'publishAnnouncement')}>
          <label>Title<input required minLength={3} name="title"/></label>
          <label>Message<textarea required minLength={5} name="body"/></label>
          <button>Publish announcement</button>
        </form></section>}
      <section><h2>Campus events</h2>{data.events.map(event=>{
        const seats=eventSeats(data,event.id);
        const registered=data.registrations.some(r=>r.eventId===event.id && r.studentId===role.id);
        const roster=registrantsForViewer(data,role.id,event.id);
        return <article key={event.id}><h3>{event.title}</h3><p>{event.venue} · {seats.available} of {seats.capacity} seats available</p>
          {role.id==='demo-student-1' && <button disabled={registered || !seats.available}
            onClick={()=>act('register',{eventId:event.id})}>{registered?'Registered':seats.available?'Register':'Full'}</button>}
          {roster && <details><summary>Attendee roster ({roster.length})</summary>
            {roster.length ? <ul>{roster.map(r=><li key={r.id}>{r.name}</li>)}</ul> : <p>No registrations yet.</p>}</details>}
        </article>;
      })}</section>
      <section><h2>Announcements</h2>{data.announcements.map(item=><article key={item.id}>
        <h3>{item.title}</h3><p>{item.body}</p></article>)}</section>
    </div>}
  </main>;
}
