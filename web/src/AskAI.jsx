import {createPortal} from 'react-dom';
import React,{useState,useRef,useEffect} from 'react';
import {Sparkles,Send,X} from 'lucide-react';
import './ask-ai.css';

const starters=['How do I register for an event?','Help me plan a study week','Explain recursion with an example'];
export default function AskAI({ref}){
 const dialog=useRef(),input=useRef(),feed=useRef();
 const [draft,setDraft]=useState(''),[messages,setMessages]=useState([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  if(feed.current)feed.current.scrollTop=feed.current.scrollHeight;
  if(!busy&&dialog.current?.open)input.current.focus();
 },[messages,busy,error]);
 async function send(value){
  const question=value.trim();
  if(!question||busy)return;
  setError('');setDraft('');setBusy(true);
  setMessages([...messages,question]);
  try{
   const response=await fetch('/api/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
    body:JSON.stringify({question,history:messages.slice(-4).map(s=>s.slice(0,1500))}),
    signal:AbortSignal.timeout(26000)
   });
   if(!response.ok)throw response.status;
   const {answer}=await response.json();
   if(!answer)throw 502;
   setMessages([...messages,question,answer]);
  }catch(status){
   setDraft(question);setMessages(messages);
   setError(status===429?'Too many requests. Try again in a minute.':status===422?'Please rephrase your question.':
    status===503?'Gemini is still being set up.':'Gemini is unavailable. Please try again shortly.');
  }finally{setBusy(false);}
 }
 function openChat(){dialog.current.showModal();input.current.focus();}
 React.useImperativeHandle(ref,()=>({openChat}));
 return createPortal(<>
  <button className="ai-launch" type="button" aria-haspopup="dialog" onClick={openChat}><Sparkles size={18}/>Ask AI</button>
  <dialog className="ai-chat" ref={dialog} aria-label="Ask AI">
   <div className="ai-head"><Sparkles size={21}/> Ask AI
    <button disabled={busy} onClick={()=>{setDraft('');setMessages([]);setError('');}}>New chat</button>
    <button aria-label="Close chat" onClick={()=>dialog.current.close()}><X size={21}/></button>
   </div>
   <div ref={feed} role="log" className="ai-feed">
    {!messages.length&&<><h2>What would you like to learn?</h2>
     <p>Ask about CampusConnect, coursework or anything else.</p>
     {starters.map(s=><button key={s} onClick={()=>{setDraft(s);input.current.focus();}}>{s}</button>)}</>}
    {messages.map((m,i)=><div className={i%2?'ai-reply':'ai-question'} key={i}><b>{i%2?'Gemini':'You'}</b>{m}</div>)}
    {busy&&<p role="status">Thinking…</p>}{error&&<p role="alert">{error}</p>}
   </div>
   <form onSubmit={e=>{e.preventDefault();send(draft);}}>
    <textarea ref={input} rows={2} aria-label="Ask Gemini" maxLength={1000} placeholder="Ask anything…" value={draft}
     disabled={busy} onChange={e=>setDraft(e.target.value)}
     onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
    <button aria-label="Send question" disabled={!draft.trim()||busy}><Send size={18}/></button>
   </form>
   <small>Messages go to Google Gemini. Keep personal details private. Verify campus information with official sources.</small>
  </dialog>
 </>,document.body);
}
