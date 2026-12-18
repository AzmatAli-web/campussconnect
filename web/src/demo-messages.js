// A fresh set of fictional conversations is created for each demo tab.
// Only the two participating roles can see each thread or its messages.
export function demoMessages(profiles){
 let sequence=0;
 const id=()=>(++sequence).toString(16).padStart(24,'0');
 const roles=Object.keys(profiles);
 const threads=roles.map(role=>({
  id:id(),participants:[role],name:'Campus help desk',status:'accepted',blocks:new Set(),reports:[],
  history:[{id:id(),body:'Welcome! The campus showcase is in the CS Auditorium.',createdAt:new Date().toISOString(),unread:false}]
 }));
 function page(rows,before){
  const index=before?rows.findIndex(row=>row.id===before)+1:0;
  return rows.slice(index,index+30);
 }
 return function request(role,route,method,body,params){
  const view=thread=>({
   id:thread.id,name:thread.name||profiles[thread.participants.find(r=>r!==role)].fullName,
   paused:thread.blocks.size>0,blockedByMe:thread.blocks.has(role),
   incoming:thread.participants[1]===role,status:thread.status,
   unread:thread.history.filter(message=>message.sender!==role&&message.unread).length
  });
  const visible=threads.filter(row=>row.participants.includes(role));
  if(route==='/conversations'){
   if(method==='GET')return page(visible,params.get('before')).map(view);
   if(method!=='POST')throw Error('Unsupported inbox action.');
   const email=body.email?.trim().toLowerCase();
   if(!email||email===profiles[role].email)throw Error('Choose a different demo user.');
   const other=roles.find(key=>profiles[key].email===email);
   const prior=visible.find(t=>other?t.participants.includes(other):t.name===email);
   if(prior)return view(prior);
   const row={id:id(),participants:other?[role,other]:[role],name:other?null:email,
    history:[],status:'pending',blocks:new Set(),reports:[]};
   threads.unshift(row);
   return view(row);
  }
  const [,,key,action]=route.split('/');
  const row=visible.find(thread=>thread.id===key);
  if(!row)throw Error('Conversation unavailable.');
  if(!action&&method==='GET')return view(row);
  if(!action&&method==='PATCH'){
   if(row.participants[1]!==role||row.status!=='pending'||row.blocks.size||
    !['accepted','declined'].includes(body.status))throw Error('Request unavailable.');
   row.status=body.status;
   return view(row);
  }
  if(action==='block'&&method==='PATCH'){
   if(body.blocked)row.blocks.add(role);else row.blocks.delete(role);
   return view(row);
  }
  if(action==='reports'&&method==='POST'){
   row.reports.push({role,messageId:body.messageId});
   return {ok:true};
  }
  if(row.status!=='accepted')throw Error('The recipient must accept this conversation first.');
  if(action==='read'&&method==='PATCH'){
   for(const message of row.history){
    if(message.sender!==role&&body.ids.includes(message.id))message.unread=false;
   }
   return {ok:true};
  }
  if(action==='messages'){
   const messageView=message=>({id:message.id,body:message.body,mine:message.sender===role,
    createdAt:message.createdAt,unread:message.sender!==role&&message.unread});
   if(method==='GET')return page(row.history,params.get('before')).map(messageView);
   if(method==='POST'){
    if(row.blocks.size)throw Error('Messaging is paused.');
    const text=body.body?.trim();
    if(!text||text.length>2000)throw Error('Enter a message of up to 2,000 characters.');
    const existing=body.clientId&&row.history.find(m=>m.sender===role&&m.clientId===body.clientId);
    if(existing)return messageView(existing);
    const message={id:id(),sender:role,clientId:body.clientId,body:text,unread:true,createdAt:new Date().toISOString()};
    row.history.unshift(message);
    return messageView(message);
   }
  }
  throw Error('Unsupported conversation action.');
 };
}
