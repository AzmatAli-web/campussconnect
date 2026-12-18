// Only identifiers present in the current account's menu can be opened.
export function pageFromHash(hash,nav){
 const page=hash.slice(1);
 return nav.some(item=>item.id===page)?page:'overview';
}
const keywords={
 calendar:'schedule free time available gap study blocks',timetable:'schedule courses lectures classes room',
 study:'weekly goals revision focus timer pomodoro session',resources:'notes lecture slides pdf books',
 assignments:'homework deadlines tasks due dates',events:'workshops register seminars',
 registrations:'my events tickets qr attendance',messages:'inbox chat conversation',
 assistant:'ai gemini ask help chatbot sources',complaints:'support problem issue report',
 societies:'clubs membership groups',notifications:'alerts updates inbox',
 fees:'finance invoice payment balance',profile:'account settings preferences',
 announcements:'news notices updates',marketplace:'buy sell shop exchange',
 lostfound:'missing lost found items',organizer:'manage event check in attendance',admin:'users administration'
};
export function searchPages(nav,query){
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const q=normalize(query);
 if(!q)return nav;
 const rank=item=>{
  const name=normalize(item.label);
  if(name===q)return 0;
  if(name.startsWith(q))return 1;
  if(name.includes(q))return 2;
  return q.split(' ').every(w=>(name+' '+(keywords[item.id]||'')).includes(w))?3:4;
 };
 return nav.filter(item=>rank(item)<4).sort((a,b)=>rank(a)-rank(b));
}
