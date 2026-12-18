// A fresh simulation for each demo tab. Only the fictional profiles share these rows.
export function demoServices({collections,registrations,profiles,id,notify}){
 const offers=collections['/marketplace'];
 const reports=collections['/admin/marketplace/reports']=[];
 const items=collections['/lost-found-items'];
 const bills=collections['/me/fees'];
 const receipts=[];
 const codes=new Map();
 const now=()=>new Date().toISOString();
 offers[0].contactAvailable=true;
 offers.push({id:id(),title:'Data structures textbook',category:'books',condition:'like_new',
  description:'Clean copy with practice problems. Collect at the library.',pricePkr:850,status:'published'});
 items.push({id:id(),kind:'lost',title:'Black USB drive',description:'Small drive on a green key ring.',
  locationText:'Library reading room',category:'electronics',status:'open',contactPreference:'helpdesk'});
 const notes=collections['/resources']=[
  ['CSC303','SQL joins','Compare INNER JOIN and LEFT JOIN with a small database.',
   'An INNER JOIN keeps only matching rows. A LEFT JOIN also keeps every row from the left table, with NULL for missing matches.\n\nTry this query\nSELECT s.name, e.course FROM students s LEFT JOIN enrolments e ON e.student_id = s.id;\n\nQuick check\nIf Ayesha has two courses and Hassan has none, the result has three rows. Hassan appears once with a NULL course.'],
  ['CSC322','CPU scheduling','Practise round robin scheduling and waiting time.',
   'Round robin gives each ready process a fixed turn. An unfinished process goes to the back of the queue.\n\nExample\nA and B arrive together. A needs 5 ms and B needs 3 ms. With a 2 ms time slice, run A, B, A, B, A. Process B finishes at 7 ms and A at 8 ms.\n\nQuick check\nWaiting time equals turnaround time minus CPU time. A waits 3 ms and B waits 4 ms.']
 ].map(([courseCode,title,description,sample])=>({id:courseCode.slice(3).padStart(24,'d'),courseCode,title,description,sample,
  program:'BSE',semester:7,status:'published',ownerId:profiles.faculty.id}));
 const check=(condition,message='Unavailable for this demo role.')=>{if(!condition)throw Error(message);};
 return function handle({role,route,method,body,params}){
  const uid=profiles[role].id,student=role==='student',admin=role==='admin';
  const [,area,key,action]=route.split('/');
  if(area==='marketplace'&&key){
   const item=offers.find(row=>row.id===key);
   check(item,'This listing is unavailable.');
   if(action==='contact'){
    check(item.status==='published'&&item.contactAvailable,'The seller has disabled contact.');
    return {email:item.ownerId===profiles.student.id?profiles.student.email:'seller@example.test'};
   }
   if(action==='reports'&&method==='POST'){
    check(item.status==='published'&&item.ownerId!==uid,'You cannot report this listing.');
    check(!reports.some(r=>r.listingId===key&&r.status==='open'&&r.reporter===uid),'You already reported this listing.');
    const report={id:id(),listingId:key,reporter:uid,reason:body.reason,detail:body.detail,createdAt:now(),status:'open'};
    reports.unshift(report);return report;
   }
   check(student&&uid===item.ownerId);
   if(action==='status'&&method==='POST'){
    check(item.status==='published'&&['sold','archived'].includes(body.status)||item.status==='sold'&&body.status==='archived');
    item.status=body.status;return item;
   }
   if(!action&&method==='PATCH'&&item.status==='published'){
    const {title,description,pricePkr,category,condition,contactConsent}=body;
    Object.assign(item,{title,description,pricePkr,category,condition,contactAvailable:!!contactConsent});
    return item;
   }
  }
  const review=route.match(/^\/admin\/marketplace\/reports\/([^/]+)\/resolve$/);
  if(review&&method==='POST'){
   const report=reports.find(r=>r.id===review[1]&&r.status==='open');
   check(admin&&report&&['archive','dismiss'].includes(body.action));
   report.status='resolved';
   if(body.action==='archive')offers.find(r=>r.id===report.listingId).status='archived';
   return report;
  }
  const matches=route.match(/^\/me\/lost-found-items\/([^/]+)\/matches$/);
  if(matches){
   const source=items.find(i=>i.id===matches[1]&&i.ownerId===uid&&i.status==='open');
   check(source&&student);
   const words=s=>s.toLowerCase().match(/[a-z0-9]{3,}/g)||[];
   return items.filter(i=>i.kind!==source.kind&&i.status==='open'&&i.category===source.category&&i.ownerId!==uid)
    .slice(0,100).map(item=>{
     const reasons=['Same category'];
     if(words(source.title).some(w=>words(item.title).includes(w)))reasons.push('Similar title');
     if(words(source.locationText).some(w=>words(item.locationText).includes(w)))reasons.push('Nearby location');
     return {item,reasons};
    }).sort((a,b)=>b.reasons.length-a.reasons.length).slice(0,5);
  }
  if(area==='lost-found-items'&&method==='PATCH'){
   const item=items.find(row=>row.id===key&&row.ownerId===uid&&row.status==='open');
   check(student&&item);
   if(body.status==='resolved')item.status='resolved';
   else for(const field of ['title','description','locationText'])if(body[field])item[field]=body[field];
   return item;
  }
  const remove=route.match(/^\/admin\/lost-found-items\/([^/]+)\/moderation$/);
  if(remove&&method==='POST'){
   const item=items.find(i=>i.id===remove[1]);
   check(admin&&item&&body.action==='remove');
   item.status='removed';return item;
  }
  if(route==='/me/resources'&&role==='faculty')return notes;
  if(route==='/me/saved-resources'){
   const ids=params.get('ids')?.split(',')||[];
   return notes.filter(n=>ids.includes(n.id)&&n.status==='published');
  }
  if(area==='resources'&&action==='archive'&&method==='POST'){
   const note=notes.find(n=>n.id===key);
   check(note&&(admin||note.ownerId===uid));
   note.status='archived';return note;
  }
  if(route==='/finance/fees'&&method==='POST'){
   check(role==='financeOfficer'&&body.studentEmail.trim().toLowerCase()===profiles.student.email,'Use student@example.test for the demo.');
   check(Number.isSafeInteger(body.amountPkr)&&body.amountPkr>0,'Enter a whole amount in PKR.');
   check(!bills.some(b=>b.invoiceNo===body.invoiceNo),'That invoice number is already in use.');
   const bill={...body,id:id(),studentEmail:profiles.student.email,status:'unpaid',paidPkr:0,outstandingPkr:body.amountPkr};
   bills.unshift(bill);notify('fee_update','Demo invoice issued',bill.title);return bill;
  }
  const payment=route.match(/^\/(finance|me)\/fees\/([^/]+)\/payments$/);
  if(payment){
   const bill=bills.find(b=>b.id===payment[2]);
   check(bill);
   if(payment[1]==='me'&&student&&method==='GET')return receipts.filter(r=>r.invoiceId===bill.id);
   check(payment[1]==='finance'&&role==='financeOfficer'&&method==='POST');
   check(body.receiptRef?.trim()&&!receipts.some(r=>r.receiptRef===body.receiptRef.trim()),'Use a new sample receipt number.');
   check(Number.isSafeInteger(body.amountPkr)&&body.amountPkr>0&&body.amountPkr<=bill.outstandingPkr,'Check the outstanding amount.');
   receipts.unshift({id:id(),invoiceId:bill.id,receiptRef:body.receiptRef.trim(),amountPkr:body.amountPkr,recordedAt:now()});
   bill.paidPkr+=body.amountPkr;bill.outstandingPkr-=body.amountPkr;
   bill.status=bill.outstandingPkr?'partially_recorded':'paid';
   notify('fee_update','Demo balance updated',bill.title);return bill;
  }
  const ticket=route.match(/^\/me\/event-registrations\/([^/]+)\/ticket$/);
  if(ticket&&method==='POST'){
   const record=registrations.find(r=>r.id===ticket[1]&&r.userId===uid);
   check(student&&record&&!record.checkedInAt,'This registration is unavailable or already checked in.');
   const entry={sampleCode:'DEMO-'+id().slice(0,8).toUpperCase(),expiresAt:new Date(Date.now()+600000).toISOString()};
   codes.set(record.id,entry);return entry;
  }
  if(area==='events'&&['attendance','check-in'].includes(action)){
   check(collections['/events'].some(e=>e.id===key&&e.organizerId===uid));
   const rows=registrations.filter(r=>r.eventId===key);
   if(action==='check-in'&&method==='POST'){
    const row=rows.find(r=>codes.get(r.id)?.sampleCode===body.code?.toUpperCase());
    check(row&&!row.checkedInAt&&Date.parse(codes.get(row.id).expiresAt)>Date.now(),'Use an unused demo code for this event within ten minutes.');
    row.checkedInAt=now();codes.delete(row.id);
    notify('event_registration','Demo attendance recorded',row.event.title);
   }
   const checkedIn=rows.filter(r=>r.checkedInAt).length;
   return {registered:rows.length,checkedIn,attendancePercent:rows.length?Math.round(checkedIn*100/rows.length):null};
  }
  return undefined;
 };
}
