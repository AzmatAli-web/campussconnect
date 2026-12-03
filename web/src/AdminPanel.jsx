import {submissionFailure} from './submission-failure.js';
import {RecordAction,RoleControls,InvitationList,Pager} from './AdminRecords.jsx';
import KnowledgeSources from './KnowledgeSources.jsx';
import React,{useState} from 'react';
import {formatDate} from './dashboard-domain.js';

const Header=({kicker,title,desc})=><div className="wc-head"><div><span className="wc-kicker">{kicker}</span><h2>{title}</h2>{desc&&<p>{desc}</p>}</div></div>;
const Empty=({text})=><p className="wc-empty">{text}</p>;
const initialReview={method:'facultyEmail',evidenceReference:'',reviewNote:'',attested:false};

export default function AdminPanel({data,setAdminPage,clearNotice,call,act,busy,showRoster,openRoster,rosters}){
 const [task,setTask]=useState(null);
 const [openedSources,setOpenedSources]=useState(false);
 const users=data.users||[],societies=data.societies||[],audits=data.audit||[],events=data.events||[];
 const [reports,setReports]=useState(null);
 const loadReports=async()=>setReports(await call('/admin/conversation-reports'));
 const [target,setTarget]=useState('');
 const [reviewRetry,setReviewRetry]=useState(false);
 const [review,setReview]=useState(initialReview);
 const [society,setSociety]=useState({name:'',slug:'',description:''});
 const [assignment,setAssignment]=useState({societyId:'',userId:''});
 const [staff,setStaff]=useState('');
 const [moderation,setModeration]=useState({userId:'',status:'suspended',reason:''});
 const [finance,setFinance]=useState({mode:'grant',userId:'',reason:'',evidenceReference:'',attested:false});
 const pending=users.filter(u=>u.requestedRole==='faculty'&&u.status==='pending'&&u.facultyVerificationStatus!=='verified');
 const active=users.filter(u=>u.status==='active'&&!u.activeRoles.includes('admin'));
 const financeCandidates=users.filter(u=>u.status==='active'&&
  u.activeRoles.includes('staff')&&!u.activeRoles.includes('admin')&&
  (finance.mode==='grant'?!u.activeRoles.includes('financeOfficer'):
    u.activeRoles.includes('financeOfficer')));
 async function approve(e){
  e.preventDefault();
  const resetReview=()=>{setTarget('');setReview(initialReview);setReviewRetry(false);};
  const ok=await act(()=>call('/admin/users/'+target+'/verify-faculty',{method:'POST',body:review}),
   'Faculty approved after independent evidence review.',err=>{
    const failure=submissionFailure('faculty',err);
    if(failure.refresh)resetReview();
    else setReviewRetry(Boolean(failure.retry));
    return failure;
   });
  if(ok)resetReview();
 }
 async function addSociety(e){e.preventDefault();const ok=await act(()=>call('/admin/societies',{method:'POST',body:society}),'Campus society created.');if(ok)setSociety({name:'',slug:'',description:''});}
 async function assign(e){e.preventDefault();await act(()=>call('/admin/society-manager-assignments',{method:'POST',body:assignment}),'Society Manager assigned.');}
 async function invite(e){e.preventDefault();const ok=await act(()=>call('/admin/staff-invitations',{method:'POST',body:{universityEmail:staff.trim()}}),'Staff invitation record created. This does not send email or automatically activate Staff access.');if(ok)setStaff('');}
 async function status(e){e.preventDefault();await act(()=>call('/admin/users/'+moderation.userId+'/status',{method:'PATCH',body:{status:moderation.status,reason:moderation.reason}}),'Account status updated.');}
 async function changeFinance(e){
  e.preventDefault();
  if(!finance.userId)return;
  const granting=finance.mode==='grant';
  const body=granting
   ? {attested:finance.attested,evidenceReference:finance.evidenceReference,reason:finance.reason}
   : {reason:finance.reason};
  const ok=await act(()=>call('/admin/finance-officers/'+finance.userId+'/'+
    (granting?'grant':'revoke'),{method:'POST',body}),
    granting?'Finance Officer access approved and logged.':'Finance Officer access revoked and logged.');
  if(ok)setFinance({mode:finance.mode,userId:'',reason:'',evidenceReference:'',attested:false});
 }
 const pageControls=name=><Pager meta={data[name+'Meta']} onPage={page=>setAdminPage(name,page)} busy={busy}/>;
 const changeTask=label=>{clearNotice();setTask(label);if(label==='Assistant knowledge sources')setOpenedSources(true);};
 const mutate=(path,method,body,message)=>act(()=>call(path,{method,body}),message);
 const tasks = {
  'Archive society': <section className="wc-panel"><h2>Archive society</h2>
   <p>Archives the society and revokes its active manager assignments. Historical records are retained.</p>
   {societies.map(group=><div key={group.id}><strong>{group.name}</strong> · {group.slug}
    <RecordAction label={'Archive '+group.name} busy={busy} submit={reason=>mutate('/admin/societies/'+group.id,'DELETE',{reason},'Society archived.')}/></div>)}
   {pageControls('societies')}</section>,
  'Current managers': <section className="wc-panel"><h2>Current society managers</h2>
   {(data.managers||[]).map(row=><div key={row.id}><strong>{row.society}</strong><p>{row.user}</p>
   <RecordAction label="Revoke assignment" busy={busy} submit={reason=>mutate('/admin/society-manager-assignments/'+row.id+'/revoke','POST',{reason},'Manager assignment revoked.')}/></div>)}
   {!data.managers?.length&&<Empty text="No active assignments on this page."/>}{pageControls('managers')}</section>,
  'Assistant knowledge sources': <KnowledgeSources call={call}/>,
  'Private messaging reports': <section className="wc-panel"><h2>Private messaging reports</h2>
   <button disabled={busy} onClick={()=>act(loadReports,'Report queue refreshed.')}>Load open reports</button>
   {reports?.length===0&&<p>No open reports.</p>}
   {reports?.map(report=><article key={report.id}>
    <h3>Reported account · {users.find(user=>user.id===report.subject)?.fullName||report.subject}</h3>
    <p>{report.reason}</p>{report.excerpt&&<blockquote>{report.excerpt}</blockquote>}
    <button disabled={busy} onClick={()=>act(async()=>{
     await call('/admin/conversation-reports/'+report.id,{method:'PATCH'});await loadReports();
    },'Report marked as reviewed.')}>Mark reviewed</button>
   </article>)}</section>,
  'Faculty verification': <section className="wc-panel"><Header kicker="FACULTY VERIFICATION" title="Approve faculty" desc="Review official faculty evidence independently before approving."/>
    <form className="wc-form" onSubmit={approve}>
     <label>Pending applicant<select value={target} required disabled={busy} onChange={e=>{setTarget(e.target.value);setReview(initialReview);setReviewRetry(false);}}><option value="">Choose a faculty applicant</option>{pending.map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}</select></label>
     <label>Evidence method<select value={review.method} onChange={e=>setReview({...review,method:e.target.value})}><option value="facultyEmail">Verified faculty roster / email</option><option value="document">Document independently reviewed</option></select></label>
     <label>Evidence reference<input required minLength="6" maxLength="300" value={review.evidenceReference} onChange={e=>setReview({...review,evidenceReference:e.target.value})}/></label>
     <label>Review note<textarea required minLength="10" rows="3" value={review.reviewNote} onChange={e=>setReview({...review,reviewNote:e.target.value})} placeholder="Describe how the evidence was verified"/></label>
     <label className="wc-checkbox"><input type="checkbox" checked={review.attested} onChange={e=>setReview({...review,attested:e.target.checked})}/>I independently verified the faculty identity.</label>
     <button className="wc-primary" disabled={busy||!target||!review.attested}>{reviewRetry?'Retry verification':'Approve Faculty'}</button>
    </form>
   </section>,
  'Create a society': <section className="wc-panel"><Header kicker="SOCIETY ACCESS" title="Create society"/>
    <form className="wc-form" onSubmit={addSociety}><label>Name<input required minLength="3" value={society.name} onChange={e=>setSociety({...society,name:e.target.value})} placeholder="Computing Society"/></label>
     <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={society.slug} onChange={e=>setSociety({...society,slug:e.target.value})} placeholder="computing-society"/></label>
     <label>Purpose<textarea required minLength="10" rows="3" value={society.description} onChange={e=>setSociety({...society,description:e.target.value})}/></label><button className="wc-primary" disabled={busy}>Create society</button></form>
   </section>,
  'Assign a society manager': <section className="wc-panel"><Header kicker="SOCIETY APPROVAL" title="Assign a manager"/>
    <form className="wc-form" onSubmit={assign}><label>Society<select value={assignment.societyId} required onChange={e=>setAssignment({...assignment,societyId:e.target.value})}><option value="">Choose society</option>{societies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
     <label>Verified campus user<select required value={assignment.userId} onChange={e=>setAssignment({...assignment,userId:e.target.value})}><option value="">Choose user</option>{active.map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}</select></label>
     <button className="wc-primary" disabled={busy||!assignment.societyId||!assignment.userId}>Assign manager</button></form>
   </section>,
  'Staff invitations': <section className="wc-panel"><Header kicker="STAFF INVITATIONS" title="Create staff invitation" desc="Invitation records expire after seven days. Email delivery and activation are separate tasks."/>
    <form className="wc-form" onSubmit={invite}><label>Official campus email<input required type="email" value={staff} onChange={e=>setStaff(e.target.value)} placeholder="staff@cuiatd.edu.pk"/></label><button className="wc-primary" disabled={busy}>Create invitation record</button></form>
    <InvitationList rows={data.invitations||[]} users={users} busy={busy} mutate={mutate}/>
    {pageControls('invitations')}
   </section>,
  'Account moderation': <section className="wc-panel"><Header kicker="ACCOUNT MODERATION" title="Suspend or reactivate" desc="Admin accounts are protected. Pending users need role-specific approval."/>
    <form className="wc-form" onSubmit={status}><label>User<select value={moderation.userId} required onChange={e=>setModeration({...moderation,userId:e.target.value})}><option value="">Choose non-Admin user</option>{active.concat(users.filter(u=>u.status==='suspended'&&!u.activeRoles.includes('admin'))).map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.status}</option>)}</select></label>
     <label>Target status<select value={moderation.status} onChange={e=>setModeration({...moderation,status:e.target.value})}><option value="suspended">Suspend</option><option value="active">Reactivate</option></select></label>
     <label>Reason<textarea required minLength="8" maxLength="500" rows="3" value={moderation.reason} onChange={e=>setModeration({...moderation,reason:e.target.value})}/></label><button className="wc-outline dangerous" disabled={busy||!moderation.userId}>Apply status change</button></form>
   </section>,
  'Finance officer access': <section className="wc-panel">
   <Header kicker="FINANCE AUTHORIZATION" title="Grant or revoke Finance Officer access"
    desc="Only active verified Staff can be approved for Finance Officer access. Verify the finance department authorization independently; role changes are recorded in the audit trail."/>
   <form className="wc-form" onSubmit={changeFinance}>
    <label>Action<select value={finance.mode} onChange={e=>setFinance({
      mode:e.target.value,userId:'',reason:'',evidenceReference:'',attested:false
    })}>
      <option value="grant">Grant Finance Officer</option>
      <option value="revoke">Revoke Finance Officer</option>
    </select></label>
    <label>Active Staff user<select required value={finance.userId}
      onChange={e=>setFinance({...finance,userId:e.target.value})}>
      <option value="">Choose an eligible Staff account</option>
      {financeCandidates.map(u=><option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}
    </select></label>
    {finance.mode==='grant'&&<>
      <label>Authorization reference<input required minLength="6" maxLength="200"
        placeholder="Finance department authorization ID"
        value={finance.evidenceReference}
        onChange={e=>setFinance({...finance,evidenceReference:e.target.value})}/></label>
      <label className="wc-checkbox"><input type="checkbox" checked={finance.attested}
        onChange={e=>setFinance({...finance,attested:e.target.checked})}/>
        I independently confirmed this Staff member is authorized by the finance office.</label>
    </>}
    <label>Reason<textarea required minLength="10" maxLength="500" rows="3"
      value={finance.reason}
      onChange={e=>setFinance({...finance,reason:e.target.value})}/></label>
    <button className={finance.mode==='revoke'?'wc-outline dangerous':'wc-primary'}
      disabled={busy||!finance.userId||(finance.mode==='grant'&&!finance.attested)}>
      {finance.mode==='grant'?'Grant restricted finance access':'Revoke finance access'}
    </button>
   </form>
  </section>,
  'Users and roles': <section className="wc-panel"><h2>Users and roles</h2>
   {users.map(user=><article key={user.id}><strong>{user.fullName}</strong><p>{user.email} · {user.status} · {user.activeRoles.join(', ')||'No active roles'}</p>
    <RoleControls user={user} mutate={mutate} busy={busy} changeTask={changeTask}/></article>)}</section>,
  'Event rosters': <section className="wc-panel"><Header kicker="RESTRICTED ROSTERS" title="Private event attendee review" desc="Only an Administrator or the event's current organizer can query registrations."/>
   {events.length?events.map(event=><div className="wc-compact" key={event.id}><span>▣</span><div><strong>{event.title}</strong><small>{event.confirmedCount}/{event.capacity} confirmed</small>{openRoster===event.id&&<div className="wc-roster"><strong>Private attendee list</strong>{!rosters[event.id]?<p>Loading…</p>:rosters[event.id].length===0?<p>No attendees yet.</p>:<ul>{rosters[event.id].map(person=><li key={person.id}><strong>{person.studentName||'Student'}</strong><small>{person.universityEmail} · {person.registrationNo||'No registration number'}</small></li>)}</ul>}</div>}</div><button className="wc-outline" onClick={()=>showRoster(event.id)}>{openRoster===event.id?'Hide':'View roster'}</button></div>):<Empty text="No published events available."/>}
  </section>,
  'Audit trail': <section className="wc-panel"><h2>Recent privileged activity</h2>
   {audits.map(row=><article key={row._id}><strong>{row.action}</strong><p>{formatDate(row.occurredAt)}</p>
    <div>Actor · {row.actorName||row.actorId} ({row.actorId})</div><div>Target · {row.targetType} · {row.targetId}</div>
    <dl>{Object.entries(row.details||{}).map(([key,value])=><React.Fragment key={key}><dt>{key}</dt><dd style={{overflowWrap:'anywhere'}}>{typeof value==='string'?value:JSON.stringify(value)}</dd></React.Fragment>)}</dl></article>)}
   {!audits.length&&<Empty text="No audit entries on this page."/>}{pageControls('audit')}</section>
 };
 return <div className="wc-stack">
  <div className="wc-admin-banner"><strong>Restricted Admin workspace</strong><small>Every operation is checked by the backend against an authenticated identity and an active Admin role.</small></div>
  <div className="wc-metrics"><div className="wc-metric"><small>Campus users</small><strong>{data.usersMeta?.total??users.length}</strong><em>Campus accounts</em></div><div className="wc-metric"><small>Published events</small><strong>{data.eventsMeta?.total??events.length}</strong><em>Campus records</em></div><div className="wc-metric"><small>Societies</small><strong>{data.societiesMeta?.total??societies.length}</strong><em>Active groups</em></div><div className="wc-metric"><small>Audit entries</small><strong>{data.auditMeta?.total??audits.length}</strong><em>Recent actions</em></div></div>
  <section className="wc-panel" aria-label="Administration tasks">
   <h2>Administration tasks</h2>
   <div className="wc-planner-actions" style={{display:'flex',flexWrap:'wrap',gap:'0.5rem'}}>
    {Object.keys(tasks).map(label=><button key={label} type="button"
     className={task===label?'wc-primary':'wc-outline'} aria-pressed={task===label}
     onClick={()=>changeTask(label)}>{label}</button>)}
   </div>
  </section>
  {['Users and roles','Faculty verification','Assign a society manager','Finance officer access','Staff invitations','Account moderation'].includes(task)&&pageControls('users')}
  {task==='Assign a society manager'&&pageControls('societies')}
  {openedSources&&<div hidden={task!=='Assistant knowledge sources'} style={task==='Assistant knowledge sources'?undefined:{display:'none'}}>{tasks['Assistant knowledge sources']}</div>}
  {task!=='Assistant knowledge sources'&&<React.Fragment key={task}>{tasks[task]}</React.Fragment>}
 </div>;
}
