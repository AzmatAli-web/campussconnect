import {createPortal} from 'react-dom';
import React,{useState,useRef,useEffect} from 'react';
import {Sparkles,Send,X,ArrowRight,Copy} from 'lucide-react';
import './ask-ai.css';

const starters=['How do I register for an event?','Help me plan a study week','Explain recursion with an example'];
// React escapes the content. Only emphasis and code get special rendering.
function Reply({text}){
 return text.split(/(`{3}[\s\S]*?`{3}|\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part,i)=>{
  if(part.startsWith('```')&&part.endsWith('```')&&part.length>=6)return <pre key={i}><code>{part.slice(3,-3).replace(/^[a-z0-9+#-]*\n/i,'')}</code></pre>;
  if(part.startsWith('**')&&part.endsWith('**')&&part.length>4)return <strong key={i}>{part.slice(2,-2)}</strong>;
  if(part.startsWith('`')&&part.endsWith('`')&&part.length>2)return <code key={i}>{part.slice(1,-1)}</code>;
  return part;
 });
}
export default function AskAI({ref,nav=[],choose}){
 const [copied,setCopied]=useState(false);
 const [pending,setPending]=useState('');
 const dialog=useRef(),input=useRef(),feed=useRef();
 const [draft,setDraft]=useState(''),[messages,setMessages]=useState([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const log=feed.current;
  if(log){
   const latest=log.querySelectorAll('.ai-reply');
   const reply=latest[latest.length-1];
   log.scrollTop=!busy&&!error&&reply?reply.offsetTop-8:log.scrollHeight;
  }
  if(!busy&&dialog.current?.open)input.current.focus();
 },[messages,busy,error]);
 async function send(value){
  const question=value.trim();
  if(!question||busy)return;
  setError('');setDraft('');setBusy(true);setCopied(false);setPending('');
  setMessages([...messages,question]);
  try{
   const response=await fetch('/api/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
    body:JSON.stringify({question,history:messages.slice(-4).map(s=>s.slice(0,1500))}),
    signal:AbortSignal.timeout(26000)
   });
   if(!response.ok){
    if(response.status===429&&(await response.json().catch(()=>({}))).error==='Provider limit')throw 'quota';
    throw response.status;
   }
   const {answer}=await response.json();
   if(typeof answer!=='string'||!answer.trim())throw 502;
   setMessages([...messages,question,answer]);
  }catch(status){
   setDraft(question);setMessages(messages);
   setError(status==='quota'?'Gemini has reached its usage limit. Try again later.':status===429?'Too many requests. Try again in a minute.':status===422?'Please rephrase your question.':
    status===503?'Gemini is still being set up.':'Gemini is unavailable. Please try again shortly.');
  }finally{setBusy(false);}
 }
 function openChat(prompt){
  if(typeof prompt==='string'){
   if(draft||busy)setPending(prompt);else setDraft(prompt);
  }
  dialog.current.showModal();input.current.focus();
 }
 const last=messages.length>0&&!busy?messages.at(-1):'';
 const relevant=nav.filter(item=>last&&last.toLowerCase().includes(item.label.toLowerCase())).slice(0,3);
 function go(id){dialog.current.close();choose(id);}
 async function copy(){
  try{await navigator.clipboard.writeText(last);setCopied(true);}
  catch{setError('Select the reply text to copy it manually.');}
 }
 React.useImperativeHandle(ref,()=>({openChat}));
 return createPortal(<>
  {!choose&&<button className="ai-launch" type="button" aria-haspopup="dialog" onClick={openChat}><Sparkles size={18}/>Ask AI</button>}
  <dialog className="ai-chat" ref={dialog} aria-label="Ask AI">
   <div className="ai-head"><Sparkles size={21}/> Ask AI
    <button disabled={busy} onClick={()=>{setDraft('');setMessages([]);setError('');setPending('');setCopied(false);}}>New chat</button>
    <button aria-label="Close chat" onClick={()=>dialog.current.close()}><X size={21}/></button>
   </div>
   <div ref={feed} role="log" className="ai-feed">
    {!messages.length&&!error&&<><h2>What would you like to learn?</h2>
     <p>Ask about CampusConnect, coursework or anything else.</p>
     {!draft&&starters.map(s=><button key={s} onClick={()=>{setDraft(s);input.current.focus();}}>{s}</button>)}</>}
    {messages.map((m,i)=><div className={i%2?'ai-reply':'ai-question'} key={i}><b>{i%2?'Gemini':'You'}</b>{i%2?<Reply text={m}/>:m}</div>)}
    {busy&&<p role="status">Thinking…</p>}
    {last&&<div className="ai-tools">
     <button onClick={copy}><Copy size={15}/>{copied?'Copied':'Copy reply'}</button>
     {relevant.map(item=><button key={item.id} onClick={()=>go(item.id)}>Open {item.label}<ArrowRight size={15}/></button>)}
    </div>}
    {error&&<><p role="alert">{error}</p>
     {nav.some(n=>n.id==='assistant')&&<button onClick={()=>go('assistant')}>Search approved campus sources</button>}</>}
    {pending&&!busy&&<button onClick={()=>{setDraft(pending);setPending('');input.current.focus();}}>Replace draft with suggested question</button>}
   </div>
   <form onSubmit={e=>{e.preventDefault();send(draft);}}>
    <textarea className={draft.length>90?'ai-long':''} ref={input} rows={2} aria-label="Ask Gemini" maxLength={1000} placeholder="Ask anything…" value={draft}
     disabled={busy} onChange={e=>setDraft(e.target.value)}
     onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
    <button aria-label="Send question" disabled={!draft.trim()||busy}><Send size={18}/></button>
   </form>
   <small>Messages go to Google Gemini. Keep personal details private. Verify campus information with official sources.</small>
  </dialog>
 </>,document.body);
}
