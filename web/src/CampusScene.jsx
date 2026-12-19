import React from 'react';
import {campusTime} from './timetable-today.js';

// Scalable landscape shared by the welcome screen and the daily overview.
function Pine({x,y,size=1,color='#18574d'}){
 return <g transform={'translate('+x+' '+y+') scale('+size+')'} fill={color}>
  <path d="M-2 0v-32h4V0zM0-110l-13 37 6-2-13 25 9-3-15 28 14-4-18 20 30-4 29 4-17-21 12 4-14-28 10 3-14-24 7 2Z"/>
  <path fill="#052e2d" opacity=".22" d="M0-110v97l29 4-17-21 12 4-14-28 10 3-14-24 7 2Z"/>
 </g>;
}
function Wing({x}){
 return <g transform={'translate('+x+' 0)'}>
  <path fill="#b66a43" d="M0 154h148v81H0z"/>
  <path fill="#194840" d="M-7 157l18-25h126l18 25z"/>
  <path fill="#37726b" d="M13 132h117l-16 25H-4z"/>
  <path fill="#ffdda0" d="M-4 155h156v5H-4zm4 41h148v4H0z"/>
  {Array.from({length:7},(_,i)=><g key={i} transform={'translate('+(8+i*20)+' 0)'}>
   <path fill="#f9da9e" d="M0 191v-18a6 6 0 0 1 12 0v18zm-2 42v-20a8 8 0 0 1 16 0v20z"/>
   <path fill="#254645" d="M2 190v-17a4 4 0 0 1 8 0v17zm-2 42v-18a6 6 0 0 1 12 0v18z"/>
   <path stroke="#e8c887" strokeWidth="1.5" d="M6 169v21M2 179h8"/>
  </g>)}
 </g>;
}
export default function CampusScene({now=Date.now()}){
 const {minute}=campusTime(now);
 return <svg className="cc-landscape" aria-hidden="true" viewBox="0 0 660 260" fill="none" preserveAspectRatio="xMidYMax meet">
  <circle cx="464" cy="94" r="67" fill="#ffcd69"/>
  <g className="cc-clouds" fill="#ffffee">
   <path d="M63 74q13-10 30-9c9-22 36-24 51-5 12-6 29-4 35 6l32 8zm354-26q17-9 31-7 18-28 43-6 12-5 20 5l30 8zm125 36q16-7 28-6 11-16 30-9 14-11 26 7l31 8z"/>
   <path d="M228 32h78l-58 3zM86 91h103l-41 3zm385-28h46l-37 2z"/>
  </g>
  <path d="M0 186l86-56 12 3 70-55 20 8 34-32 66 57 63-24 78 62 66-38 51-43 21 12 41-33 52 36v177H0z" fill="#a9cebf"/>
  <path d="M116 121l52-43 20 8 34-32 66 57-53-30 7 18-23-20-17 13 2-9-28 21 8-12-15-3zM512 98l34-30 21 12 41-33 52 36-52-20-17 16 1-8-26 18-18-11z" fill="#f9f7dd"/>
  <path d="M51 186l142-69 20 5 47-21 65 14 43 31 58-33 18 7 117-31 29 5 70-24v190H0z" fill="#78b3a4"/>
  <path d="M0 207l114-27 76-40 49 6 52-17 154 39 110-54 105-4v150H0z" fill="#4e9484"/>
  {Array.from({length:34},(_,i)=><Pine key={i} x={i*19+42} y={219-(i%5)*2} size={.28+((i*17)%19)*.019} color="#377b6c"/>)}
  <Wing x={194}/><Wing x={394}/>
  <path d="M324 232V103h88v129" fill="#994a30"/>
  <path d="M335 230V85h64v145" fill="#df8450"/>
  <path d="M335 90h9v139h-9zm56 0h8v139h-8zm-4 58h-39v4h39z" fill="#ffe4ac"/>
  <path d="M326 87l25-26 16-39 16 39 25 26z" fill="#1c504a"/>
  <path d="M326 87l25-26 16-39 4 40 12 25z" fill="#397569"/>
  <path d="M367 25V9" stroke="#0e443e" strokeWidth="2"/><path d="M368 10l17 5-17 4Z" fill="#dd7441"/>
  <path d="M327 87h80v6h-80zm-8 63h96v6h-96zm0 13h96v5h-96z" fill="#ffe5b3"/>
  <circle cx="367" cy="120" r="21" fill="#fff7d6" stroke="#93452d" strokeWidth="4"/>
  <g stroke="#163e3a" strokeWidth="3" strokeLinecap="round">
   <path d="M367 120v-15" transform={'rotate('+minute%60*6+' 367 120)'}/>
   <path d="M367 120v-10" transform={'rotate('+minute/2+' 367 120)'}/>
  </g>
  <path d="M338 235v-30a29 29 0 0 1 58 0v30" fill="#ffda97"/>
  <path d="M345 235v-30a22 22 0 0 1 44 0v30" fill="#183d39"/>
  <path d="M314 229h105v6H314zm-6 6h117v6H308z" fill="#edc896"/>
  <path d="M0 250q96-42 253-22l70 3 44 12 50-13q124-12 243-19v49H0z" fill="#83ae68"/>
  <path d="M323 241h87l53 19H264z" fill="#ffdd9b"/>
  {[80,117,158,192,222,237,492,524,548,563,597,635,659].map((x,i)=><Pine key={x} x={x} y={248-(i%3)*6}
    size={[.46,.68,1.02,.61,.94,.51,.64,.93,1.33,.67,1.05,1.55,1.12][i]} color={i%2?'#246454':'#164e46'}/>)}
  <path d="M0 246q27-21 53-13 28-22 57-1 38-27 80 1 28-9 48 9 24-7 38 18H0zm431 14q28-39 56-30 30-36 76-14 61-38 97-11v55z" fill="#316d52"/>
  <path d="M0 257q98-57 188 3H0zm489 3q48-36 82-33 42-37 89-20v53z" fill="#133f38"/>
  <g className="cc-birds" stroke="#244f49" strokeWidth="2" strokeLinecap="round">
   <path d="M251 40q7-2 12 6 2-8 10-10m7 22q5-1 9 4 2-6 7-7m-80-36q5-1 8 3 2-4 6-6"/>
  </g>
 </svg>;
}
