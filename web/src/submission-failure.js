export function submissionFailure(workflow,error) {
 const retry=['NETWORK_UNAVAILABLE','NETWORK_TIMEOUT'].includes(error.code)||[502,503,504].includes(error.status);
 if(workflow==='registration'){
  if(retry||error.code==='REQUEST_IN_PROGRESS')return {retry:true,text:'Confirmation is pending. Retry this registration using the same request.'};
  if(error.code==='ALREADY_REGISTERED')return {refresh:true,text:'A registration already exists. Check My registrations for your receipt.'};
  if(error.code==='REGISTRATION_UNAVAILABLE'||error.code==='EVENT_NOT_FOUND')return {refresh:true,text:'Registration is closed, full, or the event is unavailable. Refreshing the event list.'};
 }
 if(workflow==='faculty'){
  if(retry)return {retry:true,text:'The review could not be confirmed. Your evidence is still here. Retry verification.'};
  if(['FACULTY_ALREADY_REVIEWED','FACULTY_NOT_ELIGIBLE'].includes(error.code))return {refresh:true,text:'This applicant is no longer eligible for approval. Refreshing the applicant list.'};
 }
 return {text:error.message||'Request failed.'};
}
