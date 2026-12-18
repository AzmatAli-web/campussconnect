import React, {lazy, useMemo, useState} from 'react';
import {createDemoCampus, demoRoles, prepareDemoPlanner} from './demo-campus.js';
const CampusWorkspace = lazy(() => import('./CampusWorkspace.jsx'));

function initialRole(){
 const role=new URLSearchParams(window.location.search).get('role');
 return Object.hasOwn(demoRoles,role)?role:'student';
}
export default function PortfolioDemo() {
 const [campus] = useState(createDemoCampus);
 const [ready,setReady]=useState(false);
 React.useEffect(()=>{
  prepareDemoPlanner(campus.profiles.student);
  setReady(true);
 },[campus]);
 const [role,setRole]=useState(initialRole);
 React.useEffect(()=>{
  const sync=()=>setRole(initialRole());
  window.addEventListener('popstate',sync);
  return ()=>window.removeEventListener('popstate',sync);
 },[]);
 function switchRole(next){
  const url=new URL(window.location.href);
  url.searchParams.set('role',next);
  url.hash='';
  window.history.pushState(null,'',url);
  setRole(next);
  window.scrollTo(0,0);
 }
 const [profileVersion, refreshProfile] = useState(0);
 const user = useMemo(() => campus.visitor(role), [campus, role]);
 const profile = campus.profiles[role];
 if(!ready)return <p role="status">Loading demo…</p>;
 const demoControls=<label className="cc-role" title="Fictional campus data">
  <span>Demo</span>
  <select aria-label="View as" value={role} onChange={event => switchRole(event.target.value)}>
   {Object.entries(demoRoles).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
  </select>
 </label>;
 return <CampusWorkspace key={role} user={user} profile={profile} demoControls={demoControls}
  onProfileChange={() => refreshProfile(profileVersion + 1)} onSignOut={() => location.assign('./')}/>;
}
