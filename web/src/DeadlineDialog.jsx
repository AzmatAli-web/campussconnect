import {createPortal} from 'react-dom';
import React,{useRef,useState} from 'react';
import {Plus,X} from 'lucide-react';
import {assignmentFields,MAX_ASSIGNMENTS,nextCampusDate,readAssignments,todayAtCampus,writeAssignments} from './assignment-planner.js';

export default function DeadlineDialog({storageKey,onSave}){
 const dialog=useRef(null);
 const [error,setError]=useState(''),[min,setMin]=useState(nextCampusDate(todayAtCampus()));
 function add(event){
  event.preventDefault();
  try{
   const fields=assignmentFields(Object.fromEntries(new FormData(event.currentTarget)),todayAtCampus());
   const rows=readAssignments(storageKey);
   if(rows.length>=MAX_ASSIGNMENTS)throw Error('Remove a completed assignment from your tracker first.');
   const next=[...rows,{...fields,id:crypto.randomUUID(),done:false}];
   if(!writeAssignments(storageKey,next))throw Error('Could not save. Check your browser storage settings.');
   onSave(next,fields.title);dialog.current.close();event.currentTarget.reset();
  }catch(err){setError(err.message);}
 }
 return <>
  <button className="cc-quick-add" aria-haspopup="dialog" onClick={()=>{
   setMin(nextCampusDate(todayAtCampus()));setError('');dialog.current.showModal();
  }}><Plus size={17}/>Add deadline</button>
  {createPortal(<dialog ref={dialog} className="cc-deadline" aria-labelledby="deadline-heading">
   <form onSubmit={add}>
    <div><h2 id="deadline-heading">Add deadline</h2>
     <button type="button" aria-label="Close deadline editor" onClick={()=>dialog.current.close()}><X size={19}/></button></div>
    <label>Assignment title<input required name="title" maxLength={100} placeholder="Database lab report"/></label>
    <label>Course (optional)<input name="course" maxLength={40} placeholder="Database Systems"/></label>
    <label>Due date (PKT)<input name="due" required type="date" min={min} max="2099-12-31"/></label>
    <label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    <small>Saved in your Assignment Tracker on this browser.</small>
    {error&&<p role="alert">{error}</p>}
    <button type="submit">Save deadline</button>
   </form>
  </dialog>,document.body)}
 </>;
}
