import React,{useState} from 'react';
import {multiFactor,TotpMultiFactorGenerator} from 'firebase/auth';

export default function AuthenticatorSetup({user}){
 const [secret,setSecret]=useState(null),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [enrolled,setEnrolled]=useState(()=>multiFactor(user).enrolledFactors.some(f=>f.factorId==='totp'));
 async function enroll(event){
  event.preventDefault();setBusy(true);setError('');
  try{
   const factors=multiFactor(user);
   if(!secret)setSecret(await TotpMultiFactorGenerator.generateSecret(await factors.getSession()));
   else{
    await factors.enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret,code),'CampusConnect authenticator');
    setSecret(null);setCode('');setEnrolled(true);
   }
  }catch(err){setError(err.code==='auth/requires-recent-login'?'Sign out and sign in again to enroll.':err.message);}
  finally{setBusy(false);}
 }
 return <section className="wc-panel"><h2>Authenticator app</h2>
  {enrolled?<p>Authenticator enrolled.</p>:<form className="wc-form" onSubmit={enroll}>
   {secret&&<><p>In your authenticator app, add a time-based account for {user.email} using this setup key.</p>
    <code>{secret.secretKey}</code>
    <label>Six-digit code<input required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)}/></label></>}
   <button disabled={busy}>{secret?'Confirm enrollment':'Set up authenticator'}</button>
   {secret&&<button type="button" disabled={busy} onClick={()=>{setSecret(null);setCode('');setError('');}}>Cancel setup</button>}
  </form>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
