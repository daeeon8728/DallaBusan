import type {Locale} from '@trip-fit/domain';
import {badgeAppearance} from './badge-appearance.js';
import {courseQuestCopy} from './course-quest-copy.js';
import './course-quests.css';
const outlines=[
 'M50 5 86 19v31c0 22-15 34-36 45C29 84 14 72 14 50V19Z',
 'M50 4 89 27v45L50 96 11 72V27Z',
 'M28 8h44q17 0 17 17v44q0 17-17 17H28q-17 0-17-17V25Q11 8 28 8Z',
 'M50 4 63 13 79 13 83 29 94 41 87 56 87 73 70 78 58 92 42 86 25 87 20 71 7 59 14 43 13 26 30 21Z',
 'M50 4C73 4 91 24 91 47c0 24-18 44-41 49C27 91 9 71 9 47 9 24 27 4 50 4Z',
 'M50 3 91 44 77 81 50 96 23 81 9 44Z',
];
const colors=[['#1b6c72','#e2f3ef'],['#af6330','#fff0d9'],['#7960a3','#f0eafa'],['#b24e68','#fce9ef'],['#4266a6','#e7effd'],['#4d7838','#edf5df'],['#9b7221','#fff5cf'],['#357482','#e6f4fa']];
const symbols=[
 'M26 53q12-14 24 0t24 0M26 64q12-14 24 0t24 0M42 34a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
 'M50 66 29 44C15 25 41 17 50 34 59 17 85 25 71 44Z',
 'M50 21 59 42 80 47 59 55 50 76 42 55 21 47 42 41ZM50 35v25M37 47h26',
 'M30 25v17q0 8 9 8v24M39 25v25M47 25v17q0 8-8 8M65 25q-12 17-1 28v21M65 25v49',
 'M36 43a9 9 0 1 0 0-18 9 9 0 1 0 0 18M63 43a9 9 0 1 0 0-18 9 9 0 1 0 0 18M21 70V59q15-17 29 0v11M50 70V59q15-17 29 0v11',
];
export function CourseBadge({id,title,earned,locale}:{id:string;title:string;earned:boolean;locale:Locale}){
 const appearance=badgeAppearance(id),[ink,paper]=colors[appearance.palette]??colors[0]??['#1b6c72','#e2f3ef'],c=courseQuestCopy(locale);
 return <svg className={'course-badge'+(earned?' is-earned':'')} viewBox="0 0 100 116" role="img" aria-label={title+' · '+(earned?c.earned:c.locked)} data-badge-shape={appearance.shape} data-badge-palette={appearance.palette} style={{color:ink}}>
  <path d="m24 75-6 38 32-13 32 13-6-38" fill={ink} opacity=".3"/>
  <path d={outlines[appearance.shape]} fill={paper} stroke={ink} strokeWidth="3"/>
  <path d={symbols[appearance.symbol]} fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
  {Array.from({length:appearance.stars},(_,i)=><circle key={i} cx={50+(i-(appearance.stars-1)/2)*9} cy="16" r="1.8" fill={ink}/>)}
  <rect x="15" y="78" width="70" height="17" rx="5" fill={ink}/><text x="50" y="90" fill="white" fontSize="8" fontWeight="700" textAnchor="middle">{appearance.code}</text>
 </svg>;
}
