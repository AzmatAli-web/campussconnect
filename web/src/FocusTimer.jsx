import React,{useEffect,useState} from 'react';
import {Timer,Pause,Play,RotateCcw} from 'lucide-react';

const choices=[5,15,25,45];
const fresh=minutes=>({minutes,remaining:minutes*60000,end:null});
function restore(key){
 try{
  const timer=JSON.parse(sessionStorage.getItem(key));
  if(choices.includes(timer?.minutes)&&Number.isInteger(timer.remaining)&&timer.remaining>=0&&
    timer.remaining<=timer.minutes*60000&&(timer.end===null||Number.isSafeInteger(timer.end)))return timer;
 }catch{ /* Private browsing may disable storage. */ }
 return fresh(25);
}
const pad=number=>String(number).padStart(2,'0');

export default function FocusTimer({account,askAI}){
 const key=account+':focus-session';
 const [timer,setTimer]=useState(()=>restore(key));
 const [now,setNow]=useState(Date.now);
 const [saved,setSaved]=useState(true);
 const remaining=timer.end===null?timer.remaining:Math.max(0,timer.end-now);
 const seconds=Math.ceil(remaining/1000),finished=seconds===0;
 const running=timer.end!==null&&!finished;
 const started=running||remaining<timer.minutes*60000;
 useEffect(()=>{
  try{sessionStorage.setItem(key,JSON.stringify(timer));setSaved(true);}
  catch{setSaved(false);}
 },[key,timer]);
 useEffect(()=>{
  if(!running)return;
  const tick=()=>setNow(Date.now());
  const interval=window.setInterval(tick,1000);
  document.addEventListener('visibilitychange',tick);
  return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',tick);};
 },[running]);
 function toggle(){
  const start=Date.now();setNow(start);
  if(running)setTimer({...timer,end:null,remaining:Math.max(0,timer.end-start)});
  else setTimer({...timer,end:start+(finished?timer.minutes*60000:timer.remaining)});
 }
 return <section className={'wc-panel cc-focus'+(running?' running':'')} aria-label="Focus timer">
  <div>
   <h2><Timer size={21}/>Focus timer</h2>
   <p>{!saved?'Keep this page open while studying.':'You can open your notes and return in this tab.'}</p>
  </div>
  <div className="cc-durations" role="group" aria-label="Session length">
   {choices.map(minutes=><button key={minutes} aria-pressed={timer.minutes===minutes}
    disabled={started&&!finished} onClick={()=>setTimer(fresh(minutes))}>{minutes} min</button>)}
  </div>
  <div className="cc-clock">
   <strong style={{'--sweep':Math.min(1,remaining/(timer.minutes*60000))+'turn'}} role="timer" aria-label="Time remaining">{pad(Math.floor(seconds/60))}:{pad(seconds%60)}</strong>
   <button className="wc-primary" onClick={toggle}>{running?<Pause size={16}/>:<Play size={16}/>}
    {running?'Pause':finished?'Start again':started?'Resume':'Start focus'}</button>
   <button className="wc-outline" disabled={!started} aria-label="Reset timer" title="Reset timer"
    onClick={()=>setTimer(fresh(timer.minutes))}><RotateCcw size={16}/></button>
  </div>
  <div className="cc-focus-extra">
   {finished?<p role="status">Session complete. Take a break or check off a goal below.</p>:
    <button className="wc-outline" onClick={()=>askAI('Help me study for '+timer.minutes+' minutes. Ask which topic I want to practise first, then suggest a timed plan and a self-check.')}>Plan {timer.minutes} min with Gemini</button>}
  </div>
 </section>;
}
