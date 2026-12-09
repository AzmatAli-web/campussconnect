import React, {lazy, useMemo, useState} from 'react';
import {createDemoCampus, demoRoles} from './demo-campus.js';
const CampusWorkspace = lazy(() => import('./CampusWorkspace.jsx'));

export default function PortfolioDemo() {
 const [campus] = useState(createDemoCampus);
 const [role, setRole] = useState('student');
 const [profileVersion, refreshProfile] = useState(0);
 const user = useMemo(() => campus.visitor(role), [campus, role]);
 const profile = campus.profiles[role];
 return <>
  <div className="wc-demo-controls">
   <strong>CampusConnect demo</strong>
   <label>View as <select value={role} onChange={event => setRole(event.target.value)}>
    {Object.entries(demoRoles).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
   </select></label>
   <span>Fictional campus data</span><a href="./">Exit demo</a>
  </div>
  <CampusWorkspace key={role} user={user} profile={profile}
   onProfileChange={() => refreshProfile(profileVersion + 1)} onSignOut={() => location.assign('./')}/>
 </>;
}
