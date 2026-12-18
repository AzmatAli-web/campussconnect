import {BookOpenCheck,Sparkles,ArrowUpRight} from 'lucide-react';
import React,{useState} from 'react';

export default function CampusAssistant({call,askAI,demo}){
 const [question,setQuestion]=useState(''),[answer,setAnswer]=useState(null),[source,setSource]=useState(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function ask(event){
  event.preventDefault();setBusy(true);setError('');setAnswer(null);setSource(null);
  try{setAnswer(await call('/knowledge-sources/answer',{method:'POST',body:{question:question.trim()}}));}
  catch(err){setError(err.message);}finally{setBusy(false);}
 }
 async function openSource(){
  setBusy(true);setError('');
  try{setSource(await call('/knowledge-sources/'+answer.citation.id));}
  catch(err){setSource(null);if(err.status===404||err.status===403)setAnswer(null);setError(err.message);}
  finally{setBusy(false);}
 }
 return <div className="cc-assistant">
  <section className="wc-panel cc-ask-guide">
   <Sparkles size={26}/><h2>Study with Gemini</h2>
   <p>Get an explanation, practise a topic or find your way around CampusConnect.</p>
   <button className="wc-primary" onClick={()=>askAI()}>Open AI chat <ArrowUpRight size={17}/></button>
   <button onClick={()=>askAI('Quiz me on a topic. Ask me for the subject first, then give me one question at a time and explain my mistakes.')}>Quiz me on a topic</button>
   <button onClick={()=>askAI('Explain a concept using a simple example and one practice question. Ask me which concept first.')}>Explain a concept</button>
   <small>Keep personal details private. Gemini can make mistakes.</small>
  </section>
  <section className="wc-panel">
   <BookOpenCheck size={26}/><h2>Campus answers</h2>
   <p>Look up published information with a source you can check. This search stays in CampusConnect.</p>
   {demo&&<button onClick={()=>{setQuestion('Where is the campus project showcase?');setSource(null);setAnswer(null);setError('');}} disabled={busy}>Try the demo showcase question</button>}
  <form className="wc-stack" onSubmit={ask}><label>Search approved campus sources
   <textarea rows={3} placeholder="Ask a campus question…" value={question} maxLength={400} disabled={busy} onChange={e=>{setQuestion(e.target.value);setAnswer(null);setSource(null);setError('');}}/></label>
   <button disabled={busy||question.trim().length<3}>Search sources</button></form>
  {busy&&<p role="status">Checking campus sources…</p>}{error&&<p role="alert">{error}</p>}
  {answer?.status==='unsupported'&&<p role="status">I couldn’t find an approved source that answers this question.</p>}
  {answer?.citation&&<article><blockquote style={{whiteSpace:'pre-wrap'}}>{answer.answer}</blockquote>
   <p>{answer.citation.title} · {answer.citation.reference}</p>
   <button disabled={busy} onClick={openSource}>View cited source</button></article>}
  {source&&<section><h3>{source.title}</h3><p style={{whiteSpace:'pre-wrap'}}>{source.text}</p></section>}
 </section></div>;
}
