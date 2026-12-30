import React,{useState} from 'react';
import {CloudUpload,CloudDownload,RefreshCw} from 'lucide-react';
import {checkedCloud,localPlanner,restorePlanner,previousPlanner} from './planner-backup.js';
const endpoint='/me/planner-backup';
const count=value=>value.assignments.length+' assignments · '+value.goals.length+' goals';
export default function PlannerBackup({assignmentKey,call}){
 const [cloud,setCloud]=useState(null),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [recoverable,setRecoverable]=useState(()=>{
  try{return Boolean(previousPlanner(assignmentKey));}catch{return false;}
 });
 async function run(work){
  if(busy)return;
  setBusy(true);setError('');setNotice('');
  try{await work();}catch(err){
   if(err.code==='PLANNER_CONFLICT'||err.code==='NETWORK_TIMEOUT'||err.code==='NETWORK_UNAVAILABLE')setCloud(null);
   setError(err.message||'Planner backup failed.');
  }finally{setBusy(false);}
 }
 function refresh(){return run(async()=>setCloud(checkedCloud(assignmentKey,await call(endpoint))));}
 function backup(){
  return run(async()=>{
   const local=localPlanner(assignmentKey);
   if(!window.confirm('Save '+count(local)+' to your campus account? This replaces the previous cloud copy.'))return;
   const next=await call(endpoint,{method:'POST',body:{revision:cloud.revision,assignments:local.assignments,goals:local.goals}});
   setCloud(checkedCloud(assignmentKey,next));setNotice('Cloud backup saved. Local data was not changed.');
  });
 }
 function restore(){
  return run(async()=>{
   const local=localPlanner(assignmentKey);
   if(!window.confirm('Replace '+count(local)+' on this browser with '+count(cloud)+' from the cloud?'))return;
   restorePlanner(assignmentKey,cloud,local);
   setRecoverable(true);
   setNotice('Planner restored. Open Assignment Tracker or Study Planner to see the changes.');
  });
 }
 function recover(){
  return run(async()=>{
   const previous=previousPlanner(assignmentKey);
   if(!previous)throw Error('No previous device copy is available.');
   const local=localPlanner(assignmentKey);
   if(!window.confirm('Replace '+count(local)+' with the previous device copy ('+count(previous)+')? Your cloud copy is unchanged.'))return;
   restorePlanner(assignmentKey,previous,local);
   setNotice('Previous device copy restored. The cloud copy is unchanged.');
  });
 }
 function clear(){
  return run(async()=>{
   if(!window.confirm('Remove your cloud planner copy? Your local assignments and goals will remain.'))return;
   setCloud(checkedCloud(assignmentKey,await call(endpoint+'/clear',{method:'POST',body:{revision:cloud.revision}})));
   setNotice('Cloud backup cleared.');
  });
 }
 return <section className="wc-panel wc-stack cc-planner-backup" aria-label="Private planner backup">
  <div><span className="wc-kicker">PERSONAL PLANNER</span><h2>Planner backup</h2>
   <p>Copy your assignments and weekly study goals between signed-in devices. Backups are private to your campus account. No automatic sync; study blocks and notes remain local.</p></div>
  <div aria-live="polite">{cloud?(cloud.hasBackup?<><strong>{count(cloud)}</strong><p>Cloud revision {cloud.revision}{cloud.updatedAt&&' · '+new Date(cloud.updatedAt).toLocaleString()}</p></>:<p>No cloud backup saved.</p>):<p>Check your cloud copy before saving or restoring.</p>}</div>
  <div className="wc-planner-actions">
   <button className="wc-outline" disabled={busy} type="button" onClick={refresh}><RefreshCw size={15}/> Check cloud backup</button>
   <button className="wc-primary" disabled={busy||!cloud} type="button" onClick={backup}><CloudUpload size={15}/> Save to cloud</button>
   <button className="wc-outline" disabled={busy||!cloud?.hasBackup} type="button" onClick={restore}><CloudDownload size={15}/> Restore to this device</button>
   <button className="wc-outline dangerous" disabled={busy||!cloud?.hasBackup} type="button" onClick={clear}>Clear cloud backup</button>
   {recoverable&&<button className="wc-outline" disabled={busy} type="button" onClick={recover}>Restore previous device copy</button>}
  </div>
  {busy&&<p role="status">Working…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
