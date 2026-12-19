import React,{useEffect,useState} from 'react';
import {hasRole} from './dashboard-domain.js';

const categories={academic:'Academic',facilities:'Facilities',fees:'Fees',other:'Other'};
const statuses={submitted:'Submitted',in_review:'In review',resolved:'Resolved',closed:'Closed'};
const nextStatus={submitted:'in_review',in_review:'resolved',resolved:'closed',closed:null};
const empty={category:'academic',title:'',description:''};

export default function ComplaintsPage({profile,call,act,busy,refreshRevision}){
 const student=hasRole(profile,'student');
 const reviewer=hasRole(profile,'staff')||hasRole(profile,'admin');
 const [status,setStatus]=useState('');
 const [ownPage,setOwnPage]=useState(1);
 const [queuePage,setQueuePage]=useState(1);
 const [revision,setRevision]=useState(0);
 const [result,setResult]=useState(null);
 const key=JSON.stringify([ownPage,queuePage,status,revision,refreshRevision,profile._id]);
 const loading=result?.key!==key;
 const own=loading?[]:result.own;
 const queue=loading?[]:result.queue;
 const [error,setError]=useState('');
 const [form,setForm]=useState(empty);
 const [answers,setAnswers]=useState({});
 function load(){setRevision(n=>n+1);}
 useEffect(()=>{
  let active=true;
  setError('');
  const options={includeMeta:true};
  const params=new URLSearchParams({limit:'12',page:String(queuePage)});
  if(status)params.set('status',status);
  Promise.all([
   student?call('/me/complaints?limit=12&page='+ownPage,options):null,
   reviewer?call('/staff/complaints?'+params,options):null
  ]).then(([mine,staff])=>{
   if(!active)return;
   if(queuePage>1&&!staff?.data.length){setQueuePage(n=>n-1);return;}
   setResult({key,own:mine?.data||[],queue:staff?.data||[],ownTotal:mine?.meta.total||0,queueTotal:staff?.meta.total||0});
  }).catch(err=>{
   if(active)setResult({key,own:[],queue:[],failed:true,message:err.message});
  });
  return ()=>{active=false;};
 },[key,call,student,reviewer,status,ownPage,queuePage]);
 function pager(page,total,setPage){
  if(!total||loading)return null;
  const last=Math.ceil(total/12);
  return <div className="cc-ticket-pages">
   <span>{total} {total===1?'case':'cases'} · Page {page} of {last}</span>
   {last>1&&<>
    <button className="wc-outline" disabled={busy||page<=1} onClick={()=>setPage(page-1)}>Previous</button>
    <button className="wc-outline" disabled={busy||page>=last} onClick={()=>setPage(page+1)}>Next</button>
   </>}
  </div>;
 }
 async function submit(e){
  e.preventDefault();
  const ok=await act(()=>call('/complaints',{method:'POST',body:form}),
   'Complaint submitted. Track its status below.');
  if(ok){setForm(empty);setOwnPage(1);}
 }
 async function update(item){
  const target=nextStatus[item.status];
  if(!target)return;
  const staffResponse=(answers[item.id]??item.staffResponse??'').trim();
  if(target==='resolved'&&!staffResponse){
   setError('Add a response before marking a complaint resolved.');return;
  }
  const ok=await act(()=>call('/staff/complaints/'+item.id,{
    method:'PATCH',body:{status:target,...(staffResponse?{staffResponse}:{})}
  }),'Complaint status updated.');
  if(ok){
   setAnswers(previous=>{const next={...previous};delete next[item.id];return next;});
  }
 }
 function card(item,canUpdate=false){
  const next=nextStatus[item.status];
  const currentText=answers[item.id]??item.staffResponse??'';
  return <article className="wc-complaint" key={item.id}>
   <div className="wc-complaint-top">
    <span className="wc-tag blue">{categories[item.category]||item.category}</span>
    <span className={'wc-tag '+(item.status==='resolved'||item.status==='closed'?'good':'warn')}>
      {statuses[item.status]||item.status}
    </span>
   </div>
   <h3>{item.title}</h3>
   <p>{item.description}</p>
   {item.staffResponse&&<div className="wc-complaint-response">
    <strong>Staff response</strong><p>{item.staffResponse}</p>
   </div>}
   <small>Submitted {new Date(item.createdAt).toLocaleDateString('en-PK')}</small>
   {canUpdate&&next&&<div className="wc-complaint-actions">
    <label>Response for student
      <textarea maxLength={2000} rows={3} value={currentText}
        placeholder="Write an update visible to the student"
        onChange={e=>setAnswers(s=>({...s,[item.id]:e.target.value}))}/>
    </label>
    <button className="wc-outline" disabled={busy} onClick={()=>update(item)}>
      {statuses[next]} →
    </button>
   </div>}
  </article>;
 }
 return <div className={'wc-stack'+(student?' cc-with-editor':'')}>
  <section className="wc-panel">
   <div className="wc-head"><div>
    <span className="wc-kicker">PRIVATE STUDENT SUPPORT</span>
    <h2>Complaints & tracking</h2>
    <p>{student?'Send an issue privately to campus staff and follow the response below.':'Review private student reports and reply to the student who submitted each issue.'}</p>
   </div></div>
   {student&&<p className="wc-complaint-hint">For urgent safety incidents, contact campus security or emergency services directly. This form is not an emergency channel.</p>}
   {!loading&&result.failed&&<p role="alert">{result.message||'Could not load cases. Try refreshing.'}</p>}
   {error&&<p className="wc-complaint-error" role="alert">{error}</p>}
   {student&&<form className="wc-form wc-complaint-form" onSubmit={submit}>
    <label>Category<select value={form.category}
      onChange={e=>setForm(s=>({...s,category:e.target.value}))}>
      {Object.entries(categories).map(([value,name])=>
       <option value={value} key={value}>{name}</option>)}
    </select></label>
    <label>Subject<input minLength={5} maxLength={140} required value={form.title}
      placeholder="Describe the problem briefly"
      onChange={e=>setForm(s=>({...s,title:e.target.value}))}/></label>
    <label>Details<textarea required minLength={15} maxLength={3000}
      rows={4} value={form.description}
      placeholder="What happened and what would help?"
      onChange={e=>setForm(s=>({...s,description:e.target.value}))}/></label>
    <button type="submit" className="wc-primary" disabled={busy}>
      {busy?'Submitting…':'Submit private complaint'}
    </button>
   </form>}
  </section>
  {student&&<section className="wc-panel">
   <div className="wc-head"><div><span className="wc-kicker">MY SUBMISSIONS</span>
    <h2>My complaint history</h2>
    <p>Only complaints submitted by your verified account appear here.</p>
   </div><button className="wc-outline" onClick={load}>Refresh</button></div>
   {pager(ownPage,result?.ownTotal,setOwnPage)}
   {loading?<p>Loading complaints…</p>:result.failed?null:own.length?
    <div className="wc-complaint-grid">{own.map(x=>card(x))}</div>:
    <div className="wc-empty"><h3>No complaints submitted</h3>
      <p>Submitted issues and responses will appear here.</p></div>}
  </section>}
  {reviewer&&<section className="wc-panel">
   <div className="wc-head"><div><span className="wc-kicker">STAFF / ADMIN ONLY</span>
    <h2>Review queue</h2>
    <p>Filter by status to find reports awaiting a response.</p>
   </div><button className="wc-outline" onClick={load}>Refresh</button></div>
   <label className="cc-group">Case status
    <select disabled={busy} value={status} onChange={e=>{setQueuePage(1);setStatus(e.target.value);}}>
     <option value="">All statuses</option>
     {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select>
   </label>
   {pager(queuePage,result?.queueTotal,setQueuePage)}
   {loading?<p>Loading queue…</p>:result.failed?null:queue.length?
    <div className="wc-complaint-grid">{queue.map(x=>card(x,true))}</div>:
    <div className="wc-empty"><h3>No matching complaints</h3></div>}
  </section>}
 </div>;
}
