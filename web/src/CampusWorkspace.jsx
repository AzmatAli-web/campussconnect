import LoadBoundary from './LoadBoundary.jsx';
import AskAI from "./AskAI.jsx";
import {pageFromHash} from './navigation.js';
import {Wordmark, SidebarLinks, WorkspaceHeader} from './WorkspaceNav.jsx';
import {X} from 'lucide-react';
import './campus-brand.css';
import {submissionFailure} from './submission-failure.js';
import React,{Suspense,lazy,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {callApi} from './api.js';
import {timetablePreferenceKey} from './timetable-preference.js';
import {savedNotesKey} from './saved-notes.js';
import {plannerKey} from './assignment-planner.js';
import {hasRole,navigationFor,registrationAttemptKey} from './dashboard-domain.js';
import {Overview,Events,Registrations,Announcements,Organizer} from './WorkspacePages.jsx';
import './workspace.css';
import './timetable.css';


import './resources.css';

import './complaints.css';

import './fees.css';
import './student-web.css';
import './campus-ui.css';
import './web-refresh.css';

// Feature tabs are split into on-demand JS chunks so Student login does not
// download Staff/Admin or resource-management interfaces unnecessarily.
const TimetablePage=lazy(()=>import('./TimetablePage.jsx'));
const AcademicResourcesPage=lazy(()=>import('./AcademicResourcesPage.jsx'));
const ComplaintsPage=lazy(()=>import('./ComplaintsPage.jsx'));
const FeesPage=lazy(()=>import('./FeesPage.jsx'));
const MarketplacePage=lazy(()=>import('./MarketplacePage.jsx'));
const LostFoundPage=lazy(()=>import('./LostFoundPage.jsx'));
const SocietiesPage=lazy(()=>import('./SocietiesPage.jsx'));
const NotificationsPage=lazy(()=>import('./NotificationsPage.jsx'));
const PlannerBackup=lazy(()=>import('./PlannerBackup.jsx'));
const AssignmentPlanner=lazy(()=>import('./AssignmentPlanner.jsx'));
const StudentOverview=lazy(()=>import('./StudentOverview.jsx'));
const StudyPlanner=lazy(()=>import('./StudyPlanner.jsx'));
const CampusCalendar=lazy(()=>import('./CampusCalendar.jsx'));
const Admin=lazy(()=>import('./AdminPanel.jsx'));

const CampusAssistant=lazy(()=>import('./CampusAssistant.jsx'));
const MessagesPage=lazy(()=>import('./MessagesPage.jsx'));
const AuthenticatorSetup=lazy(()=>import('./AuthenticatorSetup.jsx'));
const titles={assistant:'Campus assistant',messages:'Private messages',profile:'My profile',overview:'Your campus at a glance',events:'Explore campus events',registrations:'My registrations',announcements:'Campus announcements',timetable:'Official academic timetable',resources:'Academic resources',assignments:'Assignment Tracker',study:'Weekly Study Planner',calendar:'My Campus Calendar',marketplace:'Student Marketplace',lostfound:'Campus Lost & Found',societies:'Campus Society Memberships',notifications:'Campus Notifications',complaints:'Private complaints & tracking',fees:'Fees & payment records',organizer:'Organizer studio',admin:'Campus administration'};
const requestsFor=(tab,profile)=>{
 const requested={};
 if(['overview','admin'].includes(tab))requested.events='/events?limit=50';
 if(tab==='overview')requested.announcements='/announcements?limit=50';
 if(hasRole(profile,'student')&&['overview','events'].includes(tab))requested.registrations='/me/event-registrations?limit=100';
 if(tab==='organizer'){
  requested.organized='/me/organized-events?limit=100';
  if(hasRole(profile,'societyManager'))requested.managed='/me/managed-societies';
 }
 if(tab==='admin'){requested.managers='/admin/society-manager-assignments?limit=25';requested.invitations='/admin/staff-invitations?limit=25';requested.users='/admin/users?limit=100';requested.societies='/societies?limit=100';requested.audit='/admin/audit-logs?limit=50';}
 return requested;
};

export default function CampusWorkspace({user,profile,onSignOut,onProfileChange,demoControls}){
 const nav=useMemo(()=>navigationFor(profile),[profile]);
 const [tab,setTab]=useState(()=>pageFromHash(location.hash,nav)),[data,setData]=useState({}),[loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(null),[revision,setRevision]=useState(0),[menu,setMenu]=useState(false);
 const [rosters,setRosters]=useState({}),[openRoster,setOpenRoster]=useState(null);
 const [adminPages,setAdminPages]=useState({});
 const idempotencyKeys=useRef(new Map());
 const [registrationRetry,setRegistrationRetry]=useState({});
 const chatRef=useRef(null);
 const menuButton=useRef(null),sidebar=useRef(null),pageHeading=useRef(null),focusHeading=useRef(false);
 const activeTab=nav.some(item=>item.id===tab)?tab:'overview';
 const call=useCallback((path,opts)=>callApi(path,user,opts),[user]);
 useEffect(()=>{
  if(profile.status!=='active'){setLoading(false);return;}
  let current=true;
  setLoading(true);
  const requests=requestsFor(activeTab,profile);
  (async()=>{
   const entries=Object.entries(requests);
   const results=await Promise.allSettled(entries.map(([name,url])=>activeTab==='admin' ? callApi(url+'&page='+(adminPages[name]||1),user,{includeMeta:true}) : callApi(url,user)));
   if(!current)return;
   const next={};const failures=[];
   results.forEach((result,i)=>{
    const name=entries[i][0];
    if(result.status==='fulfilled'){
     if(activeTab==='admin'){next[name]=result.value.data;next[name+'Meta']=result.value.meta;}
     else next[name]=Array.isArray(result.value)?result.value:[];
    }
    else failures.push(name+': '+(result.reason?.message||'Request failed'));
   });
   setData(previous=>({...previous,...next}));
   if(failures.length)setNotice({kind:'error',text:failures.join(' | ')});
   setLoading(false);
  })();
  return ()=>{current=false;};
 },[activeTab,profile,user,revision,adminPages]);
 async function act(action,success,onFailure){
  if(busy)return false;
  setBusy(true);setNotice(null);
  try{
   await action();
   setNotice({kind:'success',text:success});
   setRevision(n=>n+1);
   return true;
  }catch(err){
   const failure=onFailure?.(err);
   setNotice({kind:'error',text:failure?.text||err?.message||'Request failed.'});
   if(failure?.refresh)setRevision(n=>n+1);
   return false;
  }
  finally{setBusy(false);}
 }
 async function register(event){
  if(!hasRole(profile,'student')||busy)return;
  const key=registrationAttemptKey(idempotencyKeys.current,event.id);
  const done=await act(()=>call('/events/'+event.id+'/registrations',{
   method:'POST',headers:{'Idempotency-Key':key},
   body:{universityEmail:profile.emailNormalized,...(profile.registrationNo?{registrationNo:profile.registrationNo}:{})}
  }), 'Registration confirmed. Your personal attendance is private.', err=>{
   const failure=submissionFailure('registration',err);
   setRegistrationRetry(previous=>({...previous,[event.id]:Boolean(failure.retry)}));
   return failure;
  });
  // Network errors leave the original idempotency key in place for retry.
  if(done){
   idempotencyKeys.current.delete(event.id);
   setRegistrationRetry(previous=>({...previous,[event.id]:false}));
  }
 }
 async function showRoster(eventId){
  if(openRoster===eventId){setOpenRoster(null);return;}
  setOpenRoster(eventId);
  if(rosters[eventId])return;
  try{
   const attendees=await call('/events/'+eventId+'/registrations?limit=100');
   setRosters(prev=>({...prev,[eventId]:attendees}));
  }catch(err){setOpenRoster(null);setNotice({kind:'error',text:err?.message||'Not authorized to view attendees'});}
 }
 function closeMenu(){setMenu(false);menuButton.current?.focus();}
 useEffect(()=>{
  if(menu)sidebar.current?.querySelector('nav button[aria-current="page"]')?.focus();
  else if(focusHeading.current){focusHeading.current=false;pageHeading.current?.focus();}
 },[menu,activeTab]);
 useEffect(()=>{
  const restore=()=>{
   setTab(pageFromHash(location.hash,nav));
   setMenu(false);setNotice(null);setOpenRoster(null);
  };
  window.addEventListener('hashchange',restore);
  window.addEventListener('popstate',restore);
  return ()=>{
   window.removeEventListener('hashchange',restore);
   window.removeEventListener('popstate',restore);
  };
 },[nav]);
 useEffect(()=>{
  document.title=(user.demoRequest?'Demo · ':'')+titles[activeTab]+' | CampusConnect';
  return ()=>{document.title='CampusConnect — Student access';};
 },[activeTab,user]);
 function choose(next){
  if(!nav.some(item=>item.id===next))return;
  if(next!==activeTab)window.history.pushState(null,'','#'+next);
  if(menu)focusHeading.current=true;
  setTab(next);setMenu(false);window.scrollTo(0,0);setNotice(null);setOpenRoster(null);
 }
 async function refreshProfile(){
  await act(async()=>{const next=await call('/me');onProfileChange(next);},'Account permissions refreshed.');
 }
 const [folded,setFolded]=useState(()=>{
  try{return localStorage.getItem('cc:compact-nav')==='yes';}catch{return false;}
 });
 function toggleSidebar(){
  setFolded(!folded);
  try{localStorage.setItem('cc:compact-nav',folded?'no':'yes');}catch{ /* Use current session only. */ }
 }
 const timetableKey=timetablePreferenceKey(profile);
 const notesKey=savedNotesKey(profile);
 const assignmentKey=plannerKey(profile);
 const props={askAI:prompt=>chatRef.current?.openChat(prompt),clearNotice:()=>setNotice(null),setAdminPage:(name,page)=>setAdminPages(prev=>({...prev,[name]:page})),data,profile,user,busy,call,act,register,registrationRetry,showRoster,openRoster,rosters,choose};
 const page={
  assistant:<CampusAssistant key={profile._id} call={call} askAI={props.askAI} demo={!!user.demoRequest}/>,
  messages:<MessagesPage key={profile._id} user={user} call={call}/>,
  overview:hasRole(profile,'student')?<StudentOverview key={assignmentKey??'overview'} assignmentKey={assignmentKey} preferenceKey={timetableKey} {...props}/>:<Overview {...props}/>,
  events:<Events {...props} busy={busy||loading} revision={revision}/>,
  registrations:<Registrations {...props} revision={revision}/>,
  announcements:<Announcements {...props} revision={revision}/>,
  timetable:<TimetablePage key={timetableKey??'timetable'} preferenceKey={timetableKey} {...props}/>,
  resources:<AcademicResourcesPage key={notesKey??'resources'} notesKey={notesKey} {...props}/>,
  assignments:<AssignmentPlanner key={assignmentKey??'assignments'} storageKey={assignmentKey} openBackup={user.demoRequest?null:()=>choose('profile')}/>,
  study:<StudyPlanner askAI={props.askAI} key={assignmentKey??'study'} assignmentKey={assignmentKey} openBackup={user.demoRequest?null:()=>choose('profile')}/>,
  calendar:<CampusCalendar key={assignmentKey??'calendar'} assignmentKey={assignmentKey} preferenceKey={timetableKey} call={call}/>,
  marketplace:<MarketplacePage {...props}/>,
  lostfound:<LostFoundPage {...props}/>,
  societies:<SocietiesPage key={user.uid??profile.id} {...props} revision={revision}/>,
  notifications:<NotificationsPage {...props}/>,
  complaints:<ComplaintsPage {...props} refreshRevision={revision}/>,
  fees:<FeesPage {...props}/>,
  profile:<><form className="wc-panel wc-stack" key={profile._id} onSubmit={event=>{
   event.preventDefault();
   const values=new FormData(event.currentTarget);
   const body={fullName:values.get('fullName').trim(),registrationNo:values.get('registrationNo').trim()||null};
   act(async()=>onProfileChange(await call('/me',{method:'PATCH',body})),'Profile saved.');
  }}>
   <div className="cc-profile-head"><b>{profile.fullName?.slice(0,1)}</b><div><h2>{profile.fullName}</h2><p>{profile.emailNormalized}</p></div></div>
   <label>Full name<input required minLength={2} maxLength={120} name="fullName" defaultValue={profile.fullName}/></label>
   <label>Registration number (optional)<input minLength={3} maxLength={40} name="registrationNo" defaultValue={profile.registrationNo||''}/></label>
   <button className="wc-primary" disabled={busy}>Save profile</button>
  </form>{assignmentKey&&!user.demoRequest&&<PlannerBackup key={assignmentKey} assignmentKey={assignmentKey} call={call}/>}
   {user?.auth&&<AuthenticatorSetup key={user.uid} user={user}/>}</>,
  organizer:<Organizer {...props}/>,
  admin:<Admin {...props}/>
 }[activeTab];
 if(profile.status!=='active')return <div className="wc-locked"><div className="wc-locked-card"><div className="wc-logo">C·</div><h1>Campus account pending</h1><p>Your university profile is {profile.status}. Privileged features will remain unavailable until your account is approved.</p><button onClick={refreshProfile}>Check approval status</button><button onClick={onSignOut}>Sign out</button>{notice&&<p>{notice.text}</p>}</div></div>;
 return <div className={'wc-layout campus-ui'+(folded?' is-folded':'')}>
  <AskAI nav={nav} choose={choose} ref={chatRef} key={profile._id}/>
  <aside id="campus-sidebar" ref={sidebar} className={'wc-sidebar '+(menu?'open':'')}
   onKeyDown={event=>{if(menu&&event.key==='Escape'){event.preventDefault();closeMenu();}}}>
   <div className="cc-side-head"><Wordmark/>
    <button type="button" className="wc-close-menu" aria-label="Close campus menu" onClick={closeMenu}><X size={19}/></button>
   </div>
   <SidebarLinks {...{nav,activeTab,choose,onSignOut}} demo={Boolean(user.demoRequest)}/>
  </aside>
  {menu&&<div className="cc-shade" onClick={closeMenu}/>}
  <div className="wc-main">
   <WorkspaceHeader folded={folded} toggleSidebar={toggleSidebar} askAI={()=>chatRef.current?.openChat()} {...{nav,activeTab,choose,menu,menuButton,profile,demoControls}}
    toggleMenu={()=>menu?closeMenu():setMenu(true)} refresh={()=>setRevision(n=>n+1)}/>
   <main className="wc-content" data-page={activeTab} key={activeTab}>
    <div className={(activeTab==='overview'&&hasRole(profile,'student'))||['timetable','marketplace','lostfound','calendar','events','announcements','fees','complaints','societies','notifications','registrations','study'].includes(activeTab)||nav.find(item=>item.id===activeTab)?.label===titles[activeTab]?'cc-sr-only':'wc-hero'}>
     <h1 key={activeTab} className="campus-enter" ref={pageHeading} tabIndex={-1}>{titles[activeTab]}</h1>
    </div>
    {notice&&<div role="status" className={'wc-notice '+notice.kind}><strong>{notice.kind==='success'?'✓':'!'}</strong><p>{notice.text}</p><button aria-label="Dismiss message" onClick={()=>setNotice(null)}>×</button></div>}
    {loading&&!(activeTab==='admin'&&data.users)&&!['events','registrations','announcements','societies','assignments','complaints'].includes(activeTab)?<div className="wc-loading"><div/><div/><div/></div>:
     <Suspense fallback={<div role="status" className="wc-loading"><div/><div/><div/></div>}>
      <LoadBoundary key={activeTab} home={activeTab==='overview'?null:()=>choose('overview')}>{page}</LoadBoundary>
     </Suspense>}

   </main>
  </div>
 </div>;
}
