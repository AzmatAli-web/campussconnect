import React, {useEffect, useRef, useState} from 'react';
import {
 LayoutDashboard, CalendarDays, CalendarRange, Ticket, Megaphone, BookOpen,
 ListChecks, NotebookPen, Store, Search, Users, Bell, MessagesSquare, Wallet,
 Presentation, ShieldCheck, MessageCircle, Sparkles, CircleUserRound, Clock3,
 X, Menu, RefreshCw, LogOut, ChevronRight, GraduationCap
} from 'lucide-react';
import {displayRole} from './dashboard-domain.js';

const sections = [
 ['Workspace', {overview:LayoutDashboard, calendar:CalendarDays, timetable:Clock3,
  assignments:ListChecks, study:NotebookPen, resources:BookOpen}],
 ['Campus life', {announcements:Megaphone, events:CalendarRange, registrations:Ticket,
  societies:Users, marketplace:Store, lostfound:Search}],
 ['Services', {messages:MessagesSquare, notifications:Bell, assistant:Sparkles,
  complaints:MessageCircle, fees:Wallet, organizer:Presentation, admin:ShieldCheck, profile:CircleUserRound}]
];

export function Wordmark(){
 return <div className="cc-wordmark"><span><GraduationCap size={25}/></span>
  <div><strong>Campus<span>Connect</span></strong><small>COMSATS Abbottabad</small></div>
 </div>;
}

export function SidebarLinks({nav, activeTab, choose, onSignOut, demo}){
 return <>
  <nav aria-label="Campus workspace">
   {sections.map(([title,icons])=>{
    const links=Object.keys(icons).map(id=>nav.find(item=>item.id===id)).filter(Boolean);
    if(!links.length)return null;
    return <div className="cc-nav-section" key={title}>
     <div className="cc-section-label">{title}</div>
     {links.map(({id,label})=>{
      const Icon=icons[id];
      return <button key={id} aria-current={id===activeTab?'page':undefined}
       className={id===activeTab?'selected':''} onClick={()=>choose(id)}>
       <Icon size={18}/>{label}
      </button>;
     })}
    </div>;
   })}
  </nav>
  <div className="cc-exit">{demo?<a href="./"><LogOut size={17}/>Exit demo</a>:
   <button onClick={onSignOut}><LogOut size={17}/>Sign out</button>}</div>
 </>;
}

function PageSearch({nav,choose}){
 const dialog=useRef(null);
 const [query,setQuery]=useState('');
 const results=nav.filter(item=>item.label.toLowerCase().includes(query.toLowerCase().trim()));
 function open(){
  setQuery('');
  dialog.current.showModal();
  dialog.current.scrollTop=0;
 }
 useEffect(()=>{
  function shortcut(event){
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault();
    open();
   }
  }
  window.addEventListener('keydown',shortcut);
  return ()=>window.removeEventListener('keydown',shortcut);
 },[]);
 function go(id){
  dialog.current.close();
  choose(id);
 }
 return <>
  <button className="cc-search" onClick={open} aria-label="Search pages">
   <Search size={17}/><span>Search pages</span><kbd>Ctrl K</kbd>
  </button>
  <dialog ref={dialog} className="cc-finder" aria-label="Search campus pages">
   <div><Search size={19}/><input aria-label="Page name" placeholder="Find a campus page" value={query}
    onChange={e=>setQuery(e.target.value)}
    onKeyDown={e=>{if(e.key==='Enter'&&results.length){e.preventDefault();go(results[0].id);}}}/>
    <button aria-label="Close search" onClick={()=>dialog.current.close()}><X size={18}/></button></div>
   {results.map(item=><button key={item.id} onClick={()=>go(item.id)}>{item.label}<ChevronRight size={16}/></button>)}
   {!results.length&&<p>No matching pages. Try a shorter name.</p>}
  </dialog>
 </>;
}

export function WorkspaceHeader({askAI,nav,activeTab,choose,refresh,menuButton,menu,toggleMenu,profile,demoControls}){
 const initials=profile.fullName?.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 return <header className="wc-topbar">
  <button ref={menuButton} className="wc-mobile-menu" aria-label="Campus menu" aria-controls="campus-sidebar"
   aria-expanded={menu} onClick={toggleMenu}><Menu size={22}/></button>
  <strong className="cc-current">{nav.find(item=>item.id===activeTab)?.label}</strong>
  <PageSearch nav={nav} choose={choose}/>
  <button className="cc-ask" aria-label="Ask AI about campus or coursework" aria-haspopup="dialog" onClick={askAI}><Sparkles size={17}/>Ask AI</button>
  {demoControls}
  <button className="cc-refresh" aria-label="Refresh" title="Refresh" onClick={refresh}><RefreshCw size={17}/></button>
  <button aria-label="Open inbox" title="Messages" onClick={()=>choose('messages')}><MessagesSquare size={20}/></button>
  <button aria-label="View notifications" title="Notifications" onClick={()=>choose('notifications')}><Bell size={20}/></button>
  <button className="cc-user" aria-label="Open account" title={profile.fullName+' · '+displayRole(profile)} onClick={()=>choose('profile')}>{initials||'U'}</button>
 </header>;
}
