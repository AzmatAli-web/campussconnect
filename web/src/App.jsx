import CampusScene from './CampusScene.jsx';
import './access.css';
import './web-refresh.css';
import AskAI from "./AskAI.jsx";
import {ArrowRight,Eye,EyeOff} from 'lucide-react';
import {Wordmark} from './WorkspaceNav.jsx';
import './campus-brand.css';
import React,{useEffect,useState} from 'react';
import {createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,getMultiFactorResolver,TotpMultiFactorGenerator,signInWithEmailAndPassword,signOut,onAuthStateChanged,reload} from 'firebase/auth';
import {auth,firebaseConfigured} from './firebase';
import {callApi} from './api';
const CampusWorkspace = React.lazy(() => import('./CampusWorkspace.jsx'));
const domains=(import.meta.env.VITE_UNIVERSITY_EMAIL_DOMAIN||'').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
const matchesUniversity=email=>domains.some(domain=>email.toLowerCase().trim().endsWith('@'+domain));
const readableError=err=>{
 const map={
  'auth/email-already-in-use':'An account already exists with this email.',
  'auth/invalid-email':'Enter a valid email address.',
  'auth/weak-password':'Choose a stronger password.',
  'auth/invalid-credential':'Incorrect email or password.',
  'auth/too-many-requests':'Too many attempts; try again later.'
 };
 return map[err?.code]||err?.message||'Something went wrong.';
};
export default function App(){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
 const [mode,setMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState('');
 const [visible,setVisible]=useState(false);
 const [challenge,setChallenge]=useState(null),[otp,setOtp]=useState('');
 const [name,setName]=useState(''),[registrationNo,setRegistrationNo]=useState('');
 const [profile,setProfile]=useState(null),[needsProfile,setNeedsProfile]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  if(!auth){setLoading(false);return;}
  let current=true;
  const unsubscribe=onAuthStateChanged(auth,async(next)=>{
   setUser(next);setProfile(null);setNeedsProfile(false);setMessage('');setError('');
   setLoading(Boolean(next?.emailVerified));
   if(next){
    setPassword('');setVisible(false);
    if(next.emailVerified){
     try{
      const data=await callApi('/me',next);
      if(current&&auth.currentUser===next)setProfile(data);
     }catch(err){
      if(!current||auth.currentUser!==next)return;
      if(err.code==='PROFILE_NOT_FOUND')setNeedsProfile(true);
      else setError(readableError(err));
     }finally{if(current&&auth.currentUser===next)setLoading(false);}
    }
   }
  });
  return ()=>{current=false;unsubscribe();};
 },[]);
 function changeMode(next){
  setMode(next);setError('');setMessage('');setPassword('');setVisible(false);
 }
 async function resetPassword(event){
  event.preventDefault();setBusy(true);setError('');setMessage('');
  try{
   await sendPasswordResetEmail(auth,email.trim());
  }catch(err){
   if(err.code!=='auth/user-not-found'){
    setError(err.code==='auth/too-many-requests'?'Please wait before trying again.':'Could not request a reset. Check your email address and connection.');
    return;
   }
  }finally{setBusy(false);}
  changeMode('login');
  setMessage('If this email has an account, check your inbox and spam folder for a reset link.');
 }
 async function handleCredentials(e){
  e.preventDefault();setError('');setMessage('');
  if(mode==='register' && !matchesUniversity(email)){setError('Use an email from an approved domain: '+domains.join(', '));return;}
  setBusy(true);
  try{
   if(mode==='register'){
    const {user:created}=await createUserWithEmailAndPassword(auth,email.trim(),password);
    await sendEmailVerification(created);
    await signOut(auth);
    setMode('login');setPassword('');
    setMessage('Verification email sent. Open the email link, then sign in.');
   }else{
    const result=await signInWithEmailAndPassword(auth,email.trim(),password);
    await reload(result.user);
    await result.user.getIdToken(true);
    if(!result.user.emailVerified)setMessage('Please verify your email before creating a campus profile.');
   }
  }catch(err){
   if(err.code==='auth/multi-factor-auth-required'){
    const resolver=getMultiFactorResolver(auth,err);
    const hint=resolver.hints.find(f=>f.factorId===TotpMultiFactorGenerator.FACTOR_ID);
    if(hint){setChallenge({resolver,hint});setOtp('');}
    else setError('This sign-in requires an enrolled authenticator app.');
   }else setError(readableError(err));
  }finally{setBusy(false);}
 }
 async function finishChallenge(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   const assertion=TotpMultiFactorGenerator.assertionForSignIn(challenge.hint.uid,otp.trim());
   await challenge.resolver.resolveSignIn(assertion);setChallenge(null);setOtp('');setPassword('');
  }catch(err){setError(readableError(err));}finally{setBusy(false);}
 }
 async function afterVerification(){
  setBusy(true);setError('');setMessage('');
  try{
   await reload(auth.currentUser);
   await auth.currentUser.getIdToken(true);
   if(!auth.currentUser.emailVerified){setMessage('Email is not verified yet. Check your inbox.');return;}
   try{setProfile(await callApi('/me',auth.currentUser));}
   catch(err){if(err.code==='PROFILE_NOT_FOUND')setNeedsProfile(true);else throw err;}
  }catch(err){setError(readableError(err));}finally{setBusy(false);}
 }
 async function resend(){
  setBusy(true);setError('');setMessage('');
  try{await sendEmailVerification(auth.currentUser);setMessage('Verification email sent again.');}
  catch(err){setError(readableError(err));}finally{setBusy(false);}
 }
 async function saveProfile(e){
  e.preventDefault();setBusy(true);setError('');setMessage('');
  try{
   const created=await callApi('/auth/bootstrap-profile',auth.currentUser,{
    method:'POST',body:{fullName:name.trim(),registrationNo:registrationNo.trim()||null,requestedRole:'student'}
   });
   setProfile(created);setNeedsProfile(false);setMessage('Student profile created.');
  }catch(err){setError(readableError(err));}finally{setBusy(false);}
 }
 const signed=user&&user.emailVerified;
 if(signed&&profile) return <CampusWorkspace
  user={user} profile={profile} onSignOut={()=>signOut(auth)} onProfileChange={setProfile}
 />;
 return <main className="shell">
  <header className="access-brand"><Wordmark/><CampusScene/>
   <div className="cc-intro"><strong>Campus life,<br/>all in one place.</strong>
    <p>Find your next class, keep up with deadlines and discover what’s happening at COMSATS.</p>
   </div>
  </header>
  {!user&&<AskAI/>}
  <section className="panel">
   {!user&&!challenge&&<div className="cc-preview">
    <a className="cc-try" href="?demo=1">Explore the full CampusConnect demo <ArrowRight size={17} aria-hidden="true"/></a>
    <small>No sign-in needed. Switch between six roles with sample data.</small>
   </div>}

   <h1>{!firebaseConfigured?'Explore CampusConnect':loading?'Loading…':challenge?'Verify your sign-in':!user?(mode==='reset'?'Reset password':mode==='login'?'Welcome back':'Create your account'):!user.emailVerified?'Verify your university email':profile?'Your student profile':'Complete your campus profile'}</h1>
   {!user && !challenge && firebaseConfigured && !loading && <p className="intro">{mode==='reset'?'Enter the email you used for CampusConnect.':mode==='login'?'Sign in to your university account.':'Use your university email to create a student profile.'}</p>}
   {!firebaseConfigured&&<p className="notice">Sign-in is currently unavailable. You can still explore campus life with a demo account.</p>}
   {error&&<p role="alert" className="error">{error}</p>}
   {message&&<p role="status" className="success">{message}</p>}
   {firebaseConfigured&&!loading&&!user&&challenge&&<form onSubmit={finishChallenge}>
    <label>Authenticator code<input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" value={otp} onChange={e=>setOtp(e.target.value)}/></label>
    <button disabled={busy}>Verify sign-in</button><button type="button" disabled={busy} onClick={()=>{setChallenge(null);setOtp('');}}>Cancel</button>
   </form>}
   {firebaseConfigured&&!loading&&!user&&!challenge&&<form key={mode} onSubmit={mode==='reset'?resetPassword:handleCredentials}>
    <label>{domains.includes('gmail.com')?'Email':'University email'}<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder={'student@'+(domains[0]||'university.edu.pk')}/></label>
    {mode!=='reset'&&<div className="cc-password">
     <label htmlFor="campus-password">Password</label>
     <input id="campus-password" required minLength={6} type={visible?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)}/>
     <button className="link" type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(v=>!v)}>
      {visible?<EyeOff size={18}/>:<Eye size={18}/>}
     </button>
    </div>}
    {mode==='login'&&<button className="link cc-forgot" type="button" disabled={busy} onClick={()=>changeMode('reset')}>Forgot password?</button>}
    <button disabled={busy} type="submit">{busy?'Working…':mode==='reset'?'Send reset link':mode==='login'?'Sign in':'Create account'}</button>
    <button className="link" type="button" disabled={busy} onClick={()=>changeMode(mode==='login'?'register':'login')}>{mode==='login'?'New here? Create a student account':mode==='register'?'Already registered? Sign in':'Back to sign in'}</button>
   </form>}
   {firebaseConfigured&&!loading&&user&&!user.emailVerified&&<div className="stack">
    <p>We sent a verification link to <strong>{user.email}</strong>. After opening it, return here.</p>
    <button disabled={busy} onClick={afterVerification}>I've verified my email</button>
    <button disabled={busy} className="secondary" onClick={resend}>Resend verification email</button>
    <button className="link" onClick={()=>signOut(auth)}>Sign out</button>
   </div>}
   {firebaseConfigured&&!loading&&signed&&!needsProfile&&!profile&&<div className="stack">
    <p>Your email is verified, but your campus profile could not be loaded. Check the backend configuration, then retry.</p>
    <button disabled={busy} onClick={afterVerification}>Retry profile connection</button>
    <button className="secondary" type="button" onClick={()=>signOut(auth)}>Sign out / Switch account</button>
   </div>}
   {firebaseConfigured&&!loading&&signed&&needsProfile&&<form onSubmit={saveProfile}>
    <label>Full name<input value={name} onChange={e=>setName(e.target.value)} minLength={2} maxLength={120} required autoComplete="name"/></label>
    <label>Registration number (optional)<input value={registrationNo} onChange={e=>setRegistrationNo(e.target.value)} maxLength={40} placeholder="FA23-BSE-000"/></label>
    <button disabled={busy} type="submit">{busy?'Saving…':'Create student profile'}</button>
    <button className="link" type="button" onClick={()=>signOut(auth)}>Sign out</button>
   </form>}
  </section>
  <footer>Students must verify their official university email. Faculty, Staff and Admin access requires separate authorization.</footer>
 </main>;
}
