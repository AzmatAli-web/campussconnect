const base=(import.meta.env?.VITE_API_BASE_URL||'http://localhost:4000/api/v1').replace(/\/$/,'');
export const apiOrigin=()=>new URL(base,window.location.href).origin;
const REQUEST_TIMEOUT=20_000;
const TRANSFER_TIMEOUT=60_000;
const networkError=()=>Object.assign(new Error('Cannot reach CampusConnect. Check your connection and try again.'),{code:'NETWORK_UNAVAILABLE'});

// Bound the whole operation, including Firebase token acquisition and body reads.
// Do not automatically replay requests: a timed-out write may already be committed.
async function withDeadline(work,timeoutMs){
 const controller=new AbortController();
 let timer;
 try{
  const deadline=new Promise((_,reject)=>{
   timer=setTimeout(()=>{
    const error=Object.assign(new Error('CampusConnect took too long to respond. Check your connection and retry.'),{code:'NETWORK_TIMEOUT'});
    reject(error);
    controller.abort();
   },timeoutMs);
  });
  return await Promise.race([deadline,Promise.resolve().then(()=>work(controller.signal))]);
 }finally{clearTimeout(timer);}
}
async function campusRequest(path,user,options,consume,timeoutMs=REQUEST_TIMEOUT){
 return withDeadline(async signal=>{
  const token=await user.getIdToken();
  if(!token)throw Object.assign(new Error('Please sign in again.'),{code:'AUTH_REQUIRED'});
  // A timed-out token operation must not subsequently send a request.
  signal.throwIfAborted();
  const headers=new Headers(options.headers);
  headers.set('Authorization','Bearer '+token);
  let response;
  try{
   response=await fetch(base+path,{...options,headers,cache:'no-store',signal});
  }catch(error){if(signal.aborted)throw error;throw networkError();}
  return consume(response);
 },timeoutMs);
}
async function readEnvelope(response,fallback){
 const result=await response.json().catch(error=>{
  if(error?.name==='AbortError'||error?.name==='TimeoutError')throw error;
  if(error instanceof TypeError)throw networkError();
  return null;
 });
 if(!response.ok){
  const error=new Error(typeof result?.error?.message==='string'?result.error.message:fallback);
  error.status=response.status;
  error.code=result?.error?.code;
  throw error;
 }
 if(!result||typeof result!=='object'||Array.isArray(result)||!Object.hasOwn(result,'data'))
  throw Object.assign(new Error('Backend returned an invalid response'),{code:'INVALID_RESPONSE'});
 return result;
}
export async function callApi(path,user,{method='GET',body,headers={},includeMeta=false,timeoutMs=REQUEST_TIMEOUT}={}){
 if(user.demoRequest)return user.demoRequest(path,{method,body,includeMeta});
 return campusRequest(path,user,{
  method,headers:{Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},
  ...(body!==undefined?{body:JSON.stringify(body)}:{})
 },async response=>{
  const result=await readEnvelope(response,'Request failed');
  return includeMeta?{data:result.data,meta:result.meta}:result.data;
 },timeoutMs);
}

/** Multipart form upload: browser supplies boundary, Firebase supplies ID token. */
export async function uploadAcademicPdf(user,form){
 return campusRequest('/resources',user,{method:'POST',body:form},
  async response=>(await readEnvelope(response,'PDF upload failed.')).data,TRANSFER_TIMEOUT);
}

// Reject oversized data before retaining more than the configured byte limit.
// Content-Length alone is insufficient (streamed responses may omit it).
export async function readBoundedBlob(response,maxBytes,message){
 const declared=Number(response.headers.get('content-length')||0);
 if(declared>maxBytes){
  if(response.body)void response.body.cancel().catch(()=>{});
  throw new Error(message);
 }
 if(!response.body){
  return new Blob([],{type:response.headers.get('content-type')||''});
 }
 const reader=response.body.getReader();
 const chunks=[];
 let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxBytes){
    void reader.cancel().catch(()=>{});
    throw new Error(message);
   }
   chunks.push(value);
  }
  return new Blob(chunks,{type:response.headers.get('content-type')||''});
 }finally{reader.releaseLock();}
}

/** Authenticated binary download, NOT a public PDF URL. */
export async function downloadAcademicPdf(user,resource){
 if(!/^[0-9a-f]{24}$/.test(String(resource.id)))throw new Error('Invalid academic resource identifier.');
 const blob=await campusRequest('/resources/'+resource.id+'/file',user,{headers:{Accept:'application/pdf'}},async response=>{
  if(!response.ok){
   const data=await response.json().catch(()=>null);
   throw new Error(data?.error?.message||'PDF download unavailable.');
  }
  if((response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/pdf'){
   if(response.body)void response.body.cancel().catch(()=>{});
   throw new Error('Backend returned a non-PDF file.');
  }
  const file=await readBoundedBlob(response,8*1024*1024,'PDF exceeds the allowed size.');
  if(file.size<8||await file.slice(0,5).text()!=='%PDF-')throw new Error('Backend returned an invalid PDF.');
  return file;
 },TRANSFER_TIMEOUT);
 const name=String(resource.fileName||'campus-notes.pdf')
  .split(/[\\/]/).pop().replace(/[^a-zA-Z0-9 ._()-]/g,'_');
 const filename=/\.pdf$/i.test(name)?name:'campus-notes.pdf';
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');
 anchor.href=url;
 anchor.download=filename;
 anchor.style.display='none';
 document.body.appendChild(anchor);
 anchor.click();
 anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

/** Marketplace photos are private authenticated resources, never public image URLs. */
export async function downloadMarketplacePhoto(user,id){
 if(!/^[a-f0-9]{24}$/i.test(id))throw new Error('Invalid listing identifier.');
 return campusRequest('/marketplace/'+id+'/image',user,{headers:{Accept:'image/jpeg, image/png, image/webp'}},async response=>{
  if(!response.ok){
   if(response.body)void response.body.cancel().catch(()=>{});
   throw new Error('Marketplace image unavailable.');
  }
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!['image/jpeg','image/png','image/webp'].includes(mime)){
   if(response.body)void response.body.cancel().catch(()=>{});
   throw new Error('Unexpected photo format.');
  }
  const bytes=await readBoundedBlob(response,2*1024*1024,'Photo is too large.');
  if(!bytes.size)throw new Error('Marketplace image is empty.');
  return bytes;
 },TRANSFER_TIMEOUT);
}
export async function uploadMarketplacePhoto(user,id,file){
 if(!/^[a-f0-9]{24}$/i.test(id))throw new Error('Invalid listing identifier.');
 if(!file||file.size===0||file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))
  throw new Error('Choose a JPEG, PNG or WebP photo up to 2 MB.');
 const data=new FormData();data.append('file',file);
 return campusRequest('/marketplace/'+id+'/image',user,{method:'POST',body:data},
  async response=>(await readEnvelope(response,'Photo upload failed.')).data,TRANSFER_TIMEOUT);
}
