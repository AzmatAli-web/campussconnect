import React,{useRef,useState} from 'react';

export function Pager({meta,onPage,busy}){
 if(!meta||meta.total<=meta.limit&&meta.page===1)return null;
 const pages=Math.max(1,Math.ceil(meta.total/meta.limit));
 return <div className="wc-planner-actions">
  <button type="button" disabled={busy||meta.page<=1} onClick={()=>onPage(meta.page-1)}>Previous</button>
  <span>Page {meta.page} of {pages} · {meta.total} records</span>
  <button type="button" disabled={busy||meta.page>=pages} onClick={()=>onPage(meta.page+1)}>Next</button>
 </div>;
}

export function RecordAction({label,submit,busy}){
 const [open,setOpen]=useState(false),[reason,setReason]=useState('');
 if(!open)return <button type="button" disabled={busy} onClick={()=>setOpen(true)}>{label}</button>;
 return <form className="wc-form" onSubmit={async e=>{
  e.preventDefault();
  if(await submit(reason.trim())){setReason('');setOpen(false);}
 }}>
  <label>Reason for {label.toLowerCase()}<input required minLength={8} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
  <div><button disabled={busy||reason.trim().length<8}>Confirm {label.toLowerCase()}</button>
  <button type="button" disabled={busy} onClick={()=>{setReason('');setOpen(false);}}>Cancel</button></div>
 </form>;
}

export function RoleControls({user,mutate,busy,changeTask}){
 if(user.activeRoles.includes('admin'))return <small>Protected administrator</small>;
 const has=role=>user.activeRoles.includes(role);
 const change=(role,operation)=><RecordAction key={role+'-'+operation} label={operation+' '+role}
  submit={reason=>mutate('/admin/users/'+user.id+'/roles','PATCH',{role,operation,reason},'Account roles updated.')} busy={busy}/>;
 return <details><summary>Manage roles for {user.fullName}</summary>
  {has('student')?change('student','revoke'):user.status==='active'&&change('student','grant')}
  {has('faculty')?change('faculty','revoke'):user.requestedRole==='faculty'&&user.status==='pending'&&<button onClick={()=>changeTask('Faculty verification')}>Review faculty request</button>}
  {has('staff')?change('staff','revoke'):<button onClick={()=>changeTask('Staff invitations')}>Manage staff invitations</button>}
  {has('staff')&&<button onClick={()=>changeTask('Finance officer access')}>Manage finance access</button>}
  <button onClick={()=>changeTask(has('societyManager')?'Current managers':'Assign a society manager')}>Manage society access</button>
  {has('staff')&&has('financeOfficer')&&<p>Revoking staff access also revokes finance officer access.</p>}
 </details>;
}

export function InvitationList({rows,users,busy,mutate}){
 const deliveryKeys=useRef(new Map());
 async function send(invite,path){
  const keys=deliveryKeys.current;
  if(!keys.has(invite.id))keys.set(invite.id,crypto.randomUUID());
  if(await mutate(path+'/send','POST',{deliveryKey:keys.get(invite.id)},'Email provider accepted the invitation.'))keys.delete(invite.id);
 }
 return <><h3>Invitation history</h3>{rows.length===0&&<p>No invitations on this page.</p>}
  {rows.map(invite=>{
   const pending=invite.status==='pending',outstanding=pending||invite.status==='expired';
   const account=users.find(u=>u.email===invite.email&&u.status==='active');
   const path='/admin/staff-invitations/'+invite.id;
   return <article key={invite.id}><strong>{invite.email}</strong><p>{invite.status} · Expires {new Date(invite.expiresAt).toLocaleString()}</p>
    {invite.lastSentAt&&<p>Last sent {new Date(invite.lastSentAt).toLocaleString()}</p>}
    {pending&&invite.canSend&&<button disabled={busy} onClick={()=>send(invite,path)}>{invite.lastSentAt?'Resend invitation':'Send invitation'}</button>}
    {pending&&!invite.canSend&&<a href={'mailto:'+encodeURIComponent(invite.email)+'?subject=CampusConnect%20staff%20invitation&body=Please%20sign%20in%20to%20CampusConnect%20with%20your%20verified%20campus%20email%20and%20contact%20your%20campus%20administrator%20for%20activation.'}>Send invitation via email app</a>}
    {outstanding&&['renew','revoke'].map(action=><RecordAction key={action} label={action+' invitation'} busy={busy}
     submit={reason=>mutate(path+'/'+action,'POST',{reason},'Invitation updated.')}/>)}
    {pending&&account&&<button disabled={busy} onClick={()=>mutate(path+'/activate','POST',{userId:account.id},'Staff access activated.')}>Activate {account.fullName}</button>}
   </article>;
  })}
 </>;
}
