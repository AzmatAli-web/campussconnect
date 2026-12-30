import React, {useEffect, useRef, useState} from 'react';
import {
 LayoutDashboard, CalendarDays, CalendarRange, Ticket, Megaphone, BookOpen,
 ListChecks, NotebookPen, Store, Search, Users, Bell, MessagesSquare, Wallet,
 Presentation, ShieldCheck, MessageCircle, Sparkles, CircleUserRound, Clock3,
 X, Menu, RefreshCw, LogOut, ChevronRight, PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import {searchPages} from './navigation.js';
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
 return <div className="cc-wordmark"><span><svg width="31" height="31" viewBox="0 0 32 32" aria-hidden="true" fill="none">
   <path d="M2 23 13 5l5 8-3 5-2-4-5 9zM12 25l10-16 9 16h-6l-3-6-4 6z" fill="currentColor"/>
   <circle cx="24" cy="5" r="3" fill="#ffbf57"/>
  </svg></span>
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
       title={label} aria-label={label} className={id===activeTab?'selected':''} onClick={()=>choose(id)}>
       <Icon size={18}/><span>{label}</span>
      </button>;
     })}
    </div>;
   })}
  </nav>
  <div className="cc-exit">{demo?<a href="./" aria-label="Exit demo" title="Exit demo"><LogOut size={17}/><span>Exit demo</span></a>:
   <button onClick={onSignOut} title="Sign out" aria-label="Sign out"><LogOut size={17}/><span>Sign out</span></button>}</div>
 </>;
}

function PageSearch({nav,choose}){
 const dialog=useRef(null);
 const [query,setQuery]=useState('');
 const [cursor,setCursor]=useState(0);
 const results=searchPages(nav,query);
 function open(){
  setQuery('');setCursor(0);
  dialog.current.showModal();
  dialog.current.scrollTop=0;
 }
 useEffect(()=>{
  function shortcut(event){
   if(document.querySelector('dialog[open]'))return;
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
   <Search size={17}/><span>Find a page…</span><kbd>Ctrl K</kbd>
  </button>
  <dialog ref={dialog} className="cc-finder" aria-label="Search campus pages">
   <div><Search size={19}/><input aria-label="Page name" placeholder="Try deadlines, notes or tickets" value={query}
    role="combobox" aria-controls="campus-results" aria-expanded="true"
    aria-activedescendant={results[cursor]?'page-'+results[cursor].id:undefined}
    onChange={e=>{setQuery(e.target.value);setCursor(0);}}
    onKeyDown={e=>{
     if(!results.length)return;
     if(e.key==='Enter'){e.preventDefault();go(results[cursor]?.id||results[0].id);}
     if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const index=(cursor+(e.key==='ArrowDown'?1:-1)+results.length)%results.length;
      setCursor(index);
      document.getElementById('page-'+results[index].id)?.scrollIntoView({block:'nearest'});
     }
    }}/>
    <button aria-label="Close search" onClick={()=>dialog.current.close()}><X size={18}/></button></div>
   <section role="listbox" id="campus-results" aria-label="Matching pages">
    {results.map((item,i)=><button role="option" aria-selected={cursor===i} id={'page-'+item.id}
     key={item.id} onClick={()=>go(item.id)}>{item.label}<ChevronRight size={16}/></button>)}
   </section>
   {!results.length&&<p>No matching pages. Try a shorter name.</p>}
  </dialog>
 </>;
}

export function WorkspaceHeader({folded,toggleSidebar,askAI,nav,activeTab,choose,refresh,menuButton,menu,toggleMenu,profile,demoControls}){
 const initials=profile.fullName?.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 return <header className="wc-topbar">
  <button ref={menuButton} className="wc-mobile-menu" aria-label="Campus menu" aria-controls="campus-sidebar"
   aria-expanded={menu} onClick={toggleMenu}><Menu size={22}/></button>
  <button className="cc-fold" onClick={toggleSidebar} aria-controls="campus-sidebar" aria-expanded={!folded}
   aria-label={folded?'Expand sidebar':'Collapse sidebar'} title={folded?'Expand sidebar':'Collapse sidebar'}>
    {folded?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}
  </button>
  <span className="cc-trail">{sections.find(([,links])=>links[activeTab])?.[0]} <ChevronRight size={14}/></span>
  <strong className="cc-current">{nav.find(item=>item.id===activeTab)?.label}</strong>
  <PageSearch nav={nav} choose={choose}/>
  <button className="cc-ask" aria-label="Ask AI about campus or coursework" aria-haspopup="dialog" onClick={askAI}><Sparkles size={17}/><span>Ask AI</span></button>
  {demoControls}
  <button className="cc-refresh" aria-label="Refresh" title="Refresh" onClick={refresh}><RefreshCw size={17}/></button>
  <button aria-label="Open inbox" title="Messages" onClick={()=>choose('messages')}><MessagesSquare size={20}/></button>
  <button aria-label="View notifications" title="Notifications" onClick={()=>choose('notifications')}><Bell size={20}/></button>
  <button className="cc-user" aria-label="Open account" title={profile.fullName+' · '+displayRole(profile)} onClick={()=>choose('profile')}>{initials||'U'}</button>
 </header>;
}
