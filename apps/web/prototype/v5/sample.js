// Agent Board dogfoods itself: the Planning pipeline Epic and its "For you" orientation increment.
export const pages=['story','workshop','brief','plan']
export const names=['Story','Workshop','Brief','Plan']
export const label=p=>names[pages.indexOf(p)]

export const ROLE_GROUPS={You:'Product',Ines:'Product',Theo:'Engineering',Kai:'Engineering',Lena:'QA'}
export const roleGroupOf=(state,name)=>{
 const p=(state?.people||[]).find(x=>x.name===name)
 if(p?.roleGroup)return p.roleGroup
 return ROLE_GROUPS[name]||''
}

export const BRIEF_SECTIONS=[
 {id:'s1',n:1,title:'Summary',owner:'Product'},
 {id:'s2',n:2,title:'Problem and why now',owner:'Product'},
 {id:'s3',n:3,title:'Outcome and who it\'s for',owner:'Product'},
 {id:'s4',n:4,title:'User experience and flows',owner:'Product'},
 {id:'s5',n:5,title:'Technical approach',owner:'Engineering'},
 {id:'s6',n:6,title:'Scope and exclusions',owner:'Product'},
 {id:'s7',n:7,title:'Success criteria (expectations)',owner:'QA'},
 {id:'s8',n:8,title:'Timeline / when',owner:'Engineering'},
 {id:'s9',n:9,title:'Assumptions',owner:'Product'},
 {id:'s10',n:10,title:'Open questions',owner:null,generated:true},
 {id:'s11',n:11,title:'Sources',owner:null,generated:true},
]

const SEED_SOURCES=[
 {id:'roadmap',type:'doc',kindLabel:'Planning doc',by:'You',at:'17 Dec 16:30',rev:1,checked:true,checkedBy:'You',checkedAt:'17 Dec 16:35',path:'docs/plan/implementation-roadmap.md',title:'Handoff pilot · Implementation roadmap',
  text:['An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.',
   'Outcome: a teammate who opens the Epic finds and acts on every item that needs them without help.',
   'Rehearsal: on an 11-task Epic the walkthrough produced 11 open questions and 10 proposed links. Engineering saw 3 of 15 grouped actions.',
   'Out of scope: alerts outside the board and read or unread state.']},
 {id:'board',type:'image',kindLabel:'Screenshot',by:'Theo',at:'17 Dec 16:34',rev:1,checked:true,checkedBy:'Theo',checkedAt:'17 Dec 16:40',path:'docs/demo/v2-01-epic-board.png',capture:'ab-epic-board',img:'ab-epic-board',ref:'product',
  revs:{1:{img:'ab-epic-board',note:'For you 3 · Needs you lists three rows'}},
  title:'Epic board · For you 3',
  text:['The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting.']},
 {id:'finding',type:'finding',kindLabel:'Agent finding',by:'Theo’s agent',at:'17 Dec 16:52',rev:1,checked:true,checkedBy:'Theo',checkedAt:'17 Dec 17:00',acceptedBy:'Theo · Engineering',acceptedAt:'17 Dec',sources:['board','roadmap'],path:'packages/model/src/v2/rules/needs-you.ts',title:'Where the preview hides items · Agent finding',
  text:['Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task.',
   'Recommendation: derive the full list once and count each action.',
   'Unverified: what Product means by “one action”.']},
 {id:'flow',type:'prototype',kindLabel:'Prototype',by:'Ines',at:'17 Dec 16:45',rev:1,checked:true,checkedBy:'Ines',checkedAt:'17 Dec 16:50',img:'ab-change-card',screens:['ab-change-card','ab-still-ok','ab-reapproved'],screen:0,title:'Approve, change, Still OK · flow',
  text:['Click through the approval flow. Agent Board screen · demo data · captured 15 Dec (f8a6fdc).']},
 {id:'deck',type:'deck',kindLabel:'Deck',by:'You',at:'17 Dec 16:40',rev:1,checked:true,checkedBy:'You',checkedAt:'17 Dec 16:44',slide:0,title:'Walkthrough rehearsal · findings',
  slides:[['ab-epic-board','For you read 3 while Engineering had 15 grouped actions'],['ab-decision','A badge click jumped to the first item instead of opening the full list'],[null,'The pending plan approval was never shown']],
  text:['Walkthrough rehearsal findings from the handoff pilot.']},
 {id:'q1',type:'note',kindLabel:'Note',by:'Theo',at:'17 Dec 16:55',rev:1,checked:false,checkedBy:'',checkedAt:'',u12:true,title:'Badge count note',
  text:['Does an item with three questions add one or three to your badge?']},
]

const DEFAULT_TEXTS={
 s1:'People who open the Planning pipeline Epic miss work that needs them, because For you shows at most three items and the badge counts only those. This increment makes For you a complete, grouped list, opens each item where it lives, and makes the badge count a unit we agree on.',
 s2:'needsYou caps its result at three, and the badge shows that capped length. Clicking the badge jumps to the first item. In the walkthrough rehearsal Engineering saw 3 of 15 grouped actions, and a pending plan approval was never shown. Fixing this now removes the main handoff failure before the pilot expands.',
 s3:'For Product, Engineering, Design and QA teammates opening a shared Epic: a teammate who opens the Epic finds and acts on every item that needs them without help.',
 s4:'The badge opens For you as a grouped list. Each row opens its object directly so the person can act where it lives. The landing preview still shows the first three items, while the badge shows the full total in the agreed unit.',
 s5:'Derive the full list once in needs-you.ts (D07) instead of capping at three (max ?? 3, line 58). The landing preview slices the first three entries from that same derivation, and EpicBoard passes the full count to the badge so the preview, list and badge cannot drift apart. Older boards load unchanged.',
 s6:'In scope: one derivation for the full list and preview, opening each item where it lives, an agreed badge counting unit, and second-role verification. Out of scope: notifications outside the board (such as push), read and unread state (D08), role-based permissions, and blocking-only filtering.',
 s7:'On the 15-action fixture, every action is reachable from For you. The badge equals the list total in the agreed unit for both Product and Engineering. A plan approval is never hidden behind questions. Keyboard and phone both work.',
 s8:'Two-week planning and build window: week 1 covers the single derivation and full grouped list; week 2 covers the agreed badge counting unit and second-role verification. Target review with the pilot team on 8 Jan 2027.',
 s9:'Older boards load unchanged (owner: Theo). Approval permissions stay unchanged for the trusted-team pilot (owner: You). One derivation in needs-you.ts serves both the list and the preview (owner: Kai).',
 s10:'',
 s11:'',
}

const DEFAULT_SOURCES={
 s1:['roadmap','finding'],
 s2:['finding','board'],
 s3:['roadmap'],
 s4:['roadmap','board'],
 s5:['finding'],
 s6:['roadmap'],
 s7:['roadmap','finding'],
 s8:['roadmap'],
 s9:['finding'],
 s10:[],
 s11:[],
}

const DEFAULT_FLOW=[
 {id:'n1',title:'Today: badge stops at For you 3',cap:'ab-epic-board',edge:'',state:'ok',src:'board'},
 {id:'n2',title:'Badge opens the grouped For-you list',cap:'pending',edge:'',state:'ok',src:'finding'},
 {id:'n3',title:'Each row opens its object directly',cap:'pending',edge:'Plan review',state:'ok',src:'roadmap'},
 {id:'n5',title:'Badge counts …',cap:'',edge:'Badge total',state:'open',src:'finding',note:''},
]

const DEFAULT_ASSUMPTIONS=[
 {id:'a1',text:'Older boards load unchanged.',owner:'Theo'},
 {id:'a2',text:'Approval permissions stay unchanged for the trusted-team pilot.',owner:'You'},
 {id:'a3',text:'One derivation in needs-you.ts serves both the list and the preview.',owner:'Kai'},
]

export function buildBrief({scenario='planning',version=1,sources=[],idea='',at='18 Dec 11:40',fresh=false,changedS4=false}={}){
 const checkedSources=sources.filter(s=>s.checked&&!s.proposed)
 const srcIds=checkedSources.map(s=>s.id)
 const sourceRevs=Object.fromEntries(checkedSources.map(s=>[s.id,s.rev||1]))
 const sections=BRIEF_SECTIONS.map(def=>{
  if(def.generated){
   return {id:def.id,n:def.n,title:def.title,owner:null,generated:true,status:null,text:'',sources:[],discussion:[],proposals:[],notes:[],edited:''}
  }
  let text=DEFAULT_TEXTS[def.id]||''
  if(fresh&&def.id==='s1'&&idea.trim()){
   text=`Idea: ${idea.trim().replace(/([^.!?])$/,'$1.')} `+text
  }
  if(changedS4&&def.id==='s4'){
   text='The badge opens For you as a grouped list and shows the full total in the agreed unit, updating immediately when items are resolved. Each row opens its object directly; the landing preview shows the first three.'
  }
  const status=fresh?'Draft':(changedS4&&def.id==='s4')?'Changed':'Confirmed'
  const confirmedBy=status==='Confirmed'?(def.owner==='Engineering'?'Theo':def.owner==='QA'?'Lena':'You'):''
  const confirmedAt=status==='Confirmed'?'18 Dec 11:40':''
  const linked=(DEFAULT_SOURCES[def.id]||[]).filter(id=>!srcIds.length||srcIds.includes(id))
  const finalSources=linked.length?linked:srcIds.slice(0,2)
  return {
   id:def.id,n:def.n,title:def.title,owner:def.owner,generated:false,
   status,confirmedBy,confirmedAt,text,sources:finalSources,
   discussion:def.id==='s4'&&!fresh?[{who:'Ines',text:'The landing preview keeps three rows. Should it say how many more are waiting?',quote:'',at:'10:48'}]:[],
   proposals:[],notes:[],
   edited:changedS4&&def.id==='s4'?'Updated from board rev 2 · 19 Dec 10:42':''
  }
 })
 return {
  version,
  generatedAt:at,
  sourceRevs,
  sections,
  assumptions:DEFAULT_ASSUMPTIONS.map(a=>({...a})),
  flow:DEFAULT_FLOW.map(n=>({...n})),
 }
}

const DEFAULT_U12_OPTIONS=[
 {title:'Each action once',body:'A task with three open questions adds 3.',trade:'Matches the success criterion. The badge can exceed the number of rows.',rec:true},
 {title:'Each row once',body:'Matches the current grouping, so a task with three questions adds 1.',trade:'Simple, but the badge undercounts actions and disagrees with the success criterion.'},
 {title:'Blocking actions only',body:'Counts only actions that block other work.',trade:'Depends on blocking status, which does not exist yet.'},
]

export function makeU12({answered=false}={}){
 return {
  id:'count',
  code:'U12',
  title:'What does the For-you badge count?',
  detail:'The grouped list shows rows, while the success criterion says actions. Does a task with three questions add one or three to your badge?',
  sectionId:'s4',
  addressee:'Product',
  slideId:'',
  status:answered?'Answered':'Blocks',
  options:DEFAULT_U12_OPTIONS.map(o=>({...o})),
  answer:answered?'Each action once':'',
  answeredBy:answered?'You':'',
  answeredAt:answered?'18 Dec 11:45':'',
  rejected:answered?DEFAULT_U12_OPTIONS.filter(o=>o.title!=='Each action once').map(o=>({title:o.title,why:o.trade})):[],
  assumption:'',
  assumptionOwner:'',
  by:'Theo',
  at:'17 Dec 16:55',
 }
}

const SEED_DECISIONS=[
 {id:'D07',dimensionId:'approach',title:'One rule derives the list and the preview',chosen:'needsYou returns every item, and the landing preview shows its first three.',by:'Theo · Engineering, You · Product',at:'18 Dec',
  rejected:[{title:'A separate inbox query',why:'The rules drift apart.'},{title:'Raise the cap to 10',why:'It still hides items.'}],src:['finding']},
 {id:'D09',dimensionId:'approach',title:'The badge opens the full list',chosen:'The badge click opens the grouped For-you dialog.',by:'Ines · Product design, Kai · Engineering',at:'18 Dec',
  rejected:[{title:'Jump to the first item',why:'It hides every other item waiting on you.'}],src:['board']},
 {id:'D08',dimensionId:'approach',title:'Reading an item leaves it outstanding',chosen:'An item stays in For you until it is acted on.',by:'You · Product lead, Theo · Engineering',at:'18 Dec',
  rejected:[{title:'Clear an item when it is opened (“mark as read”)',why:'An opened item would vanish before anyone acted on it.'}],src:['roadmap']},
]

export const PLAN_DIMENSIONS=[
 {id:'intention',title:'Intention',cites:['s2'],src:['finding','board']},
 {id:'outcome',title:'Outcome + Success criteria',cites:['s3','s7'],src:['roadmap','finding']},
 {id:'context',title:'Context',cites:['s1','s4'],src:['roadmap','board']},
 {id:'scope',title:'Scope in / Scope out',cites:['s6'],src:['roadmap']},
 {id:'approach',title:'Approach',cites:['s5'],src:['finding']},
 {id:'uncertainty',title:'Uncertainty',cites:['s9','s10'],src:['finding']},
 {id:'commitment',title:'Commitment',cites:['s8'],src:['roadmap']},
]

export function buildPlan({agreedAll=false,changedContext=false,version=1}={}){
 const sigs=()=>({Product:{by:'You',at:'18 Dec 11:50'},Engineering:{by:'Theo',at:'18 Dec 11:55'}})
 const emptySigs=()=>({Product:null,Engineering:null})
 const dimensions=PLAN_DIMENSIONS.map(def=>{
  const isChanged=changedContext&&def.id==='context'
  const isAgreed=agreedAll||(changedContext&&def.id!=='context')
  return {
   id:def.id,title:def.title,cites:[...def.cites],src:[...def.src],
   status:isChanged?'Changed':isAgreed?'Agreed':'Draft',
   agreedVersion:isAgreed?version:isChanged?1:null,
   signatures:isAgreed?sigs():emptySigs(),
  }
 })
 return {
  dimensions,
  decisions:SEED_DECISIONS.map(d=>({...d,rejected:d.rejected.map(r=>({...r})),src:[...d.src]})),
 }
}

export function dimensionsForSection(state,secId){
 const dims=(state?.plan?.dimensions||[]).filter(d=>(d.cites||[]).includes(secId))
 return dims.length?dims.map(d=>d.id):['plan']
}

export function blockersForDimension(state,dimId){
 const dim=(state?.plan?.dimensions||[]).find(d=>d.id===dimId)
 if(!dim)return []
 return (state?.items||[]).filter(it=>it.status==='Blocks'&&(dim.cites||[]).includes(it.sectionId))
}

export function dimensionCanAgree(state,dim){
 if(!state?.brief||!dim)return {ok:false,reason:'Generate a Brief in Workshop first.'}
 const unconfirmed=(dim.cites||[]).map(id=>(state.brief.sections||[]).find(s=>s.id===id)).filter(s=>s&&!s.generated&&s.status!=='Confirmed')
 if(unconfirmed.length)return {ok:false,reason:`Confirm ${unconfirmed.map(s=>'§'+s.n).join(', ')} in Brief first.`}
 const blocks=blockersForDimension(state,dim.id)
 if(blocks.length)return {ok:false,reason:`Resolve ${blocks.map(b=>b.code).join(', ')} first.`}
 return {ok:true,reason:''}
}

export function planStatus(state){
 const dims=state?.plan?.dimensions||[]
 if(!dims.length)return 'Draft'
 if(dims.some(d=>d.status==='Changed'))return 'Changed'
 if(dims.every(d=>d.status==='Agreed'))return 'Agreed'
 return 'Draft'
}

function snapshotPlan(state,{by='',at='',reason='',changedDimensions=[]}={}){
 if(!state?.plan)return
 if(!state.history)state.history={brief:[],plan:[],story:[],workshop:[]}
 if(!Array.isArray(state.history.plan))state.history.plan=[]
 const citedTexts={}
 for(const d of state.plan.dimensions||[]){
  for(const sid of d.cites||[]){
   const s=(state.brief?.sections||[]).find(x=>x.id===sid)
   if(s&&!s.generated)citedTexts[sid]={n:s.n,title:s.title,text:s.text}
  }
 }
 const agreedVers=(state.plan.dimensions||[]).map(d=>d.agreedVersion).filter(Boolean)
 const snapVersion=agreedVers.length?Math.max(...agreedVers):(state.brief?.version||1)
 state.history.plan.push({
  id:'hp-'+Date.now().toString(36)+'-'+state.history.plan.length,
  kind:'plan',
  version:snapVersion,
  at:at||state.dates?.now||'19 Dec 10:42',
  by:by||state.viewer||'You',
  reason,
  changedDimensions:[...changedDimensions],
  citedTexts,
  plan:JSON.parse(JSON.stringify(state.plan)),
 })
}

export function canResolveItem(state,item,who){
 const r=roleGroupOf(state,who||state?.viewer||'You')
 return r==='Product'||r==='Engineering'||(item&&r===item.addressee)
}

export function answerUnclearItem(state,itemId,answerText,{by='',at=''}={}){
 const it=(state?.items||[]).find(x=>x.id===itemId)
 const actor=by||state?.viewer||'You'
 if(!it||!canResolveItem(state,it,actor))return false
 const ans=String(answerText||'').trim()
 if(!ans)return false
 it.status='Answered'
 it.answer=ans
 it.answeredBy=actor
 it.answeredAt=at||state?.dates?.now||'19 Dec 10:42'
 it.rejected=(it.options||[]).filter(o=>o.title!==ans).map(o=>({title:o.title,why:o.trade||''}))
 return true
}

export function assumeUnclearItem(state,itemId,assumptionText,ownerName,{by='',at=''}={}){
 const it=(state?.items||[]).find(x=>x.id===itemId)
 const actor=by||state?.viewer||'You'
 if(!it||!canResolveItem(state,it,actor))return false
 const txt=String(assumptionText||'').trim()
 const own=String(ownerName||'').trim()
 if(!txt||!own)return false
 it.status='Assumed'
 it.assumption=txt
 it.assumptionOwner=own
 it.assumedBy=actor
 it.assumedAt=at||state?.dates?.now||'19 Dec 10:42'
 return true
}

export function agreePlanDimensions(state,{dimensionId='',by='',at=''}={}){
 const actor=by||state?.viewer||'You'
 const role=roleGroupOf(state,actor)
 if(role!=='Product'&&role!=='Engineering')return {ok:false,reason:'Only Product and Engineering agree the Plan.'}
 const stamp=at||state?.dates?.now||'19 Dec 10:42'
 const dims=state?.plan?.dimensions||[]
 const targets=dimensionId?dims.filter(d=>d.id===dimensionId):dims.filter(d=>d.status!=='Agreed')
 if(!targets.length)return {ok:false,reason:'Nothing waiting for agreement.'}
 if(!dimensionId){
  const anyBlocks=(state?.items||[]).filter(it=>it.status==='Blocks')
  if(anyBlocks.length)return {ok:false,reason:`Resolve ${anyBlocks.map(b=>b.code).join(', ')} first.`}
  for(const dim of targets){
   const check=dimensionCanAgree(state,dim)
   if(!check.ok)return check
  }
 }
 const updated=[]
 for(const dim of targets){
  const check=dimensionCanAgree(state,dim)
  if(!check.ok){
   if(dimensionId)return check
   continue
  }
  dim.signatures||={Product:null,Engineering:null}
  if(!dim.signatures[role]){
   dim.signatures[role]={by:actor,at:stamp,briefVersion:state.brief?.version||1}
   if(dim.signatures.Product&&dim.signatures.Engineering){
    dim.status='Agreed'
    dim.agreedVersion=state.brief?.version||1
   }
   updated.push(dim.id)
  }
 }
 if(!updated.length)return {ok:false,reason:`${role} agreement already recorded.`}
 return {ok:true,updated,role,planStatus:planStatus(state)}
}

export function raiseUnclearItem(state,{sectionId='s4',title='',detail='',by='',at='',slideId='',options=null}={}){
 if(!state.items)state.items=[]
 const sec=(state.brief?.sections||[]).find(s=>s.id===sectionId)
 const addressee=sec?.owner||'Product'
 const num=state.items.length+1
 const id='q'+Date.now().toString(36)+num
 const code='Q'+num
 const item={
  id,code,
  title:String(title||'').trim(),
  detail:String(detail||'').trim(),
  sectionId,
  addressee,
  slideId:slideId||'',
  status:'Blocks',
  options:Array.isArray(options)?options.map(o=>({...o})):[],
  answer:'',answeredBy:'',answeredAt:'',
  rejected:[],
  assumption:'',assumptionOwner:'',
  by:by||state.viewer||'You',
  at:at||state.dates?.now||'19 Dec 10:42',
 }
 // Owner Answer 9: if a new blocker appears after agreement, snapshot prior Plan before pushing the new blocker.
 const hitDims=(state.plan?.dimensions||[]).filter(d=>(d.cites||[]).includes(sectionId)&&(d.status==='Agreed'||d.signatures?.Product||d.signatures?.Engineering))
 if(hitDims.length){
  snapshotPlan(state,{by:item.by,at:item.at,reason:`New blocker ${item.code} raised on ${sectionId}`,changedDimensions:hitDims.map(d=>d.id)})
 }
 state.items.push(item)
 if(hitDims.length){
  hitDims.forEach(d=>{
   if(d.status==='Agreed')d.status='Changed'
   d.signatures={Product:null,Engineering:null}
  })
 }
 return item
}

export function pendingMaterial(state){
 const brief=state?.brief
 if(!brief)return []
 const seen=brief.sourceRevs||{}
 return (state.sources||[]).filter(s=>s.checked&&!s.proposed&&((seen[s.id]||0)<(s.rev||1)))
}

export function applyBriefSectionChange(state,secId,newText,{kind='Meaning',by='',at='',note=''}={}){
 const brief=state?.brief
 if(!brief)return {changed:false}
 const sec=(brief.sections||[]).find(s=>s.id===secId)
 if(!sec||sec.generated)return {changed:false}
 const next=String(newText??'')
 if(next===sec.text)return {changed:false}
 const actorName=by||state.viewer||'You'
 const stamp=at||state.dates?.now||'19 Dec 10:42'
 const isWording=kind==='Wording'
 const wasConfirmed=sec.status==='Confirmed'
 if(!state.history)state.history={brief:[],plan:[],story:[],workshop:[]}
 if(!Array.isArray(state.history.brief))state.history.brief=[]
 // Snapshot prior Brief before mutation and advance version automatically.
 state.history.brief.push({
  id:'hb-'+Date.now().toString(36)+'-'+state.history.brief.length,
  kind:'brief',
  version:brief.version,
  at:stamp,
  by:actorName,
  changedSections:[secId],
  changeKind:isWording?'Wording':'Meaning',
  brief:JSON.parse(JSON.stringify(brief)),
 })
 // Snapshot prior Plan before mutating Brief version or section text (Q23 / PR-7).
 const hitDims=!isWording?(state.plan?.dimensions||[]).filter(d=>(d.cites||[]).includes(secId)&&(d.status==='Agreed'||d.signatures?.Product||d.signatures?.Engineering)):[]
 if(hitDims.length){
  snapshotPlan(state,{by:actorName,at:stamp,reason:`Cited section §${sec.n} changed`,changedDimensions:hitDims.map(d=>d.id)})
 }
 brief.version=(brief.version||1)+1
 state.briefVersion=brief.version
 sec.text=next
 sec.edited=note||`${isWording?'Wording':'Meaning'} edit by ${actorName} · ${stamp}`
 if(!isWording){
  if(wasConfirmed){
   sec.status='Changed'
   sec.confirmedBy=''
   sec.confirmedAt=''
  }
  // Owner Answer 13: only a meaning change marks Story Out of date.
  if(state.story)state.story.stale=true
  // Task 20 & Owner Answer 9: reopen only dimensions citing this section.
  if(hitDims.length){
   hitDims.forEach(d=>{
    if(d.status==='Agreed')d.status='Changed'
    d.signatures={Product:null,Engineering:null}
   })
  }
 }
 state.lastAppliedSections=[secId]
 state.lastChangeKind=isWording?'Wording':'Meaning'
 return {changed:true,version:brief.version,secId,kind:isWording?'Wording':'Meaning',reopened:!isWording&&wasConfirmed}
}

export function buildStoryFromBrief(brief,{by='You',at='18 Dec 11:40',stale=false,prevStory=null}={}){
 if(!brief)return null
 const byId=id=>(brief.sections||[]).find(s=>s.id===id)
 const WORD_NUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20}
 const NUM_WORD=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty']
 const parseCount=tok=>{
  if(!tok)return null
  const low=String(tok).trim().toLowerCase()
  if(low in WORD_NUM)return WORD_NUM[low]
  const n=Number.parseInt(low,10)
  return Number.isFinite(n)&&n>0?n:null
 }
 const numWord=n=>n>=0&&n<NUM_WORD.length?NUM_WORD[n]:String(n)
 const plain=t=>{
  const s=String(t||'')
   .replace(/\((?:D0\d|U\d+)\)/gi,'')
   .replace(/\bProduct,\s*Engineering,\s*Design\s*and\s*QA\b/gi,'everyone on the team')
   .replace(/\bEngineering\b/g,'Theo’s team')
   .replace(/\bthe agreed unit\b/gi,'one clear count')
   .replace(/\ban agreed badge counting unit\b/gi,'one clear badge count')
   .replace(/\bits object\b/gi,'the item')
   .replace(/\bwhen items are resolved\b/gi,'as he finishes each item')
   .replace(/\bas items are resolved\b/gi,'as he finishes each item')
   .replace(/\b(Workshop|Brief|Plan|Product|QA|Draft|Confirmed|Changed|Blocks|Assumed|Answered|Agreed|Checked|Not checked|Up to date|Out of date)\b/g,'')
   .replace(/\b(agreed|agree|agreeing|agrees|confirmed|confirm|confirming|confirms|resolved|object|objects|section|sections|dimension|dimensions|citation|citations|version|versions|source|sources|agent|agents|generate|generated|status)\b/gi,'')
   .replace(/§\d*/g,'')
   .replace(/\b(?:U\d+|D0\d)\b/g,'')
   .replace(/\(\s*\)/g,'')
   .replace(/\s+([,.;:!?])/g,'$1')
   .replace(/\s{2,}/g,' ')
   .trim()
  return s?s[0].toUpperCase()+s.slice(1):''
 }
 const splitSentences=t=>String(t||'').split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean)
 const isShaping=cites=>cites.map(byId).some(s=>s&&!s.generated&&s.status!=='Confirmed')
 const prevBeat=id=>(prevStory?.beats||[]).find(b=>b.id===id)?.text||''
 const s1=byId('s1'),s2=byId('s2'),s4=byId('s4'),s6=byId('s6'),s8=byId('s8')
 const s1Edited=s1&&s1.text!==DEFAULT_TEXTS.s1
 const s2Edited=s2&&s2.text!==DEFAULT_TEXTS.s2
 const s4Edited=s4&&s4.text!==DEFAULT_TEXTS.s4
 const s6Edited=s6&&s6.text!==DEFAULT_TEXTS.s6
 const s8Edited=s8&&s8.text!==DEFAULT_TEXTS.s8

 const DEFAULT_BEATS={
  headline:'Everyone who opens the Epic sees all the work waiting for them.',
  today:'On Tuesday morning Theo opens the board and sees "For you 3". The sidebar lists three rows, and clicking the badge jumps straight to the first one. Nothing on screen hints that twelve more items are waiting behind them, including an approval that needs his sign-off.',
  after:'After this change, Theo opens the same board and the badge shows the full count. Clicking it opens one grouped list of every waiting item, and each row takes him straight to where he can act. An item stays in the list until he finishes it—merely opening it never clears it.',
  whyNow:'In our latest rehearsal, Theo’s team saw only 3 of 15 waiting actions and missed a pending approval altogether. Fixing the count and the list removes the main handoff miss before more teams join the pilot.',
  notDoing:'We are not adding alerts outside the board, read or unread states, role-based permissions, or a separate filter for urgent items.',
  when:'Target review with the pilot team is 8 Jan 2027, following a two-week build window.',
 }

 const extractCap=text=>{
  const str=String(text||'')
  const m=str.match(/\bcaps?\b[^.?!]{0,40}?\bat\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/i)
   ||str.match(/\b(?:at most|limit(?:ed)? (?:of|to)|stops? at|up to)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/i)
  return m?parseCount(m[1]):null
 }
 const extractTotal=text=>{
  const m=String(text||'').match(/\b\d+\s+of\s+(\d+)\b/i)
  const n=m?parseCount(m[1]):null
  return n&&n>1?n:15
 }
 const extractPreviewCount=text=>{
  const str=String(text||'')
  const m=str.match(/\blanding preview\b[^.?!]{0,40}?\bfirst\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i)
   ||str.match(/\bshows?\s+(?:the\s+)?first\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i)
  return m?parseCount(m[1]):null
 }

 const parsedCap=s2Edited?extractCap(s2.text):3
 const parsedTotal=s2Edited?extractTotal(s2.text):15
 const validCap=parsedCap!==null&&parsedCap>=1&&parsedCap<parsedTotal
 const sceneCap=s2Edited?(validCap?parsedCap:(prevStory?.scene?.cap??3)):3
 const sceneTotal=s2Edited?(validCap?parsedTotal:(prevStory?.scene?.total??15)):15

 const headlineText=()=>{
  if(!s1Edited)return DEFAULT_BEATS.headline
  const first=plain(splitSentences(s1.text)[0]||'')
  return first&&first.split(/\s+/).length<=24?first:DEFAULT_BEATS.headline
 }

 const todayText=()=>{
  if(!s2Edited)return DEFAULT_BEATS.today
  if(!validCap)return prevBeat('today')||DEFAULT_BEATS.today
  const more=sceneTotal-sceneCap
  return `On Tuesday morning Theo opens the board and sees "For you ${sceneCap}". The sidebar lists ${numWord(sceneCap)} ${sceneCap===1?'row':'rows'}, and clicking the badge jumps straight to the first one. Nothing on screen hints that ${numWord(more)} more ${more===1?'item is':'items are'} waiting behind them, including an approval that needs his sign-off.`
 }

 const afterText=()=>{
  if(!s4Edited)return DEFAULT_BEATS.after
  const frame='After this change, Theo opens the same board and the badge shows the full count. Clicking it opens one grouped list of every waiting item, and each row takes him straight to where he can act.'
  const previewCount=extractPreviewCount(s4.text)
  const previewWord=numWord(previewCount||3)
  if(/updating immediately|updates? immediately/i.test(s4.text||'')){
   return `${frame} The badge updates immediately as he finishes each item, while the landing preview still shows the first ${previewWord}.`
  }
  if(previewCount!==null&&previewCount!==3){
   return `${frame} The landing preview still shows the first ${previewWord}, and an item stays in the list until he finishes it.`
  }
  return prevBeat('after')||DEFAULT_BEATS.after
 }

 const whyNowText=(todayOut)=>{
  if(!s2Edited)return DEFAULT_BEATS.whyNow
  const baseSents=new Set(splitSentences(DEFAULT_TEXTS.s2))
  const sents=splitSentences(s2.text)
  const nowSents=sents.filter(x=>!baseSents.has(x)&&/\b(now|rehearsal|pilot|handoff|before)\b/i.test(x))
  const picked=nowSents.length?nowSents.join(' '):(sents.length>1&&!baseSents.has(sents[sents.length-1])?sents[sents.length-1]:'')
  const cleaned=picked?plain(picked):''
  if(!cleaned||todayOut.toLowerCase().includes(cleaned.toLowerCase()))return DEFAULT_BEATS.whyNow
  return cleaned.replace(/([^.!?])$/,'$1.')
 }

 const scopeOutText=()=>{
  if(!s6Edited)return DEFAULT_BEATS.notDoing
  const m=String(s6.text||'').match(/Out of scope:\s*([^.]*\.?)/i)
  const cleaned=plain(m?`We are not including ${m[1]}`:s6.text)
  return cleaned?cleaned.replace(/([^.!?])$/,'$1.'):DEFAULT_BEATS.notDoing
 }

 const whenText=()=>{
  if(!s8Edited)return DEFAULT_BEATS.when
  const cleaned=plain(s8.text)
  return cleaned?cleaned.replace(/([^.!?])$/,'$1.'):DEFAULT_BEATS.when
 }

 const todayOut=todayText()
 const afterOut=afterText()
 const whyNowOut=whyNowText(todayOut)
 const sceneShaping=isShaping(['s2','s4'])

 const beats=[
  {
   id:'headline',
   label:'Headline',
   cites:['s1'],
   shaping:isShaping(['s1']),
   text:headlineText(),
  },
  {
   id:'today',
   label:'The scene today',
   cites:['s2','s4'],
   shaping:sceneShaping,
   visual:'today',
   text:todayOut,
  },
  {
   id:'after',
   label:'The same scene after',
   cites:['s2','s4'],
   shaping:sceneShaping,
   visual:'after',
   text:afterOut,
  },
  {
   id:'why-now',
   label:'Why now',
   cites:['s2'],
   shaping:isShaping(['s2']),
   text:whyNowOut,
  },
  {
   id:'not-doing',
   label:'What we are not doing',
   cites:['s6'],
   shaping:isShaping(['s6']),
   text:scopeOutText(),
  },
  {
   id:'when',
   label:'When',
   cites:['s8'],
   shaping:isShaping(['s8']),
   text:whenText(),
  },
 ]

 return {
  briefVersion:brief.version||1,
  updatedBy:by,
  updatedAt:at,
  stale:!!stale,
  scene:{cap:sceneCap,total:sceneTotal},
  beats,
 }
}

export function updateStoryFromBrief(state,{by='',at=''}={}){
 if(!state?.brief)return false
 if(roleGroupOf(state,by||state.viewer||'You')!=='Product')return false
 if(!state.history)state.history={brief:[],plan:[],story:[],workshop:[]}
 if(!Array.isArray(state.history.story))state.history.story=[]
 const prevStory=state.story?JSON.parse(JSON.stringify(state.story)):null
 if(prevStory){
  state.history.story.push({
   id:'hs-'+Date.now().toString(36)+'-'+state.history.story.length,
   kind:'story',
   version:prevStory.briefVersion,
   at:prevStory.updatedAt||at||state.dates?.now||'19 Dec 10:42',
   by:prevStory.updatedBy||'You',
   story:prevStory,
  })
 }
 state.story=buildStoryFromBrief(state.brief,{by:by||state.viewer||'You',at:at||state.dates?.now||'19 Dec 10:42',stale:false,prevStory})
 return true
}

export function snapshotWorkshop(state,{by='',at='',reason=''}={}){
 if(!state)return
 if(!state.history)state.history={brief:[],plan:[],story:[],workshop:[]}
 if(!Array.isArray(state.history.workshop))state.history.workshop=[]
 const srcs=(state.sources||[]).filter(x=>!x.proposed).map(x=>({
  id:x.id,title:x.title,kindLabel:x.kindLabel||x.type,rev:x.rev||1,checked:!!x.checked,by:x.by||'',at:x.at||'',
  text:Array.isArray(x.text)?x.text.join(' '):String(x.text||'')
 }))
 state.history.workshop.push({
  id:'hw-'+Date.now().toString(36)+'-'+state.history.workshop.length,
  kind:'workshop',
  version:state.history.workshop.length+1,
  at:at||state.dates?.now||'19 Dec 10:42',
  by:by||state.viewer||'You',
  reason:reason||'Workshop snapshot',
  sources:JSON.parse(JSON.stringify(srcs)),
 })
}

export function sample(scenario='planning'){
 if(scenario==='delivery')scenario='agreed'
 const empty=scenario==='empty',agreedPreset=scenario==='agreed',changedPreset=scenario==='changed'
 const sources=empty?[]:SEED_SOURCES.map(s=>({...s,text:Array.isArray(s.text)?[...s.text]:[String(s.text||'')],revs:s.revs?JSON.parse(JSON.stringify(s.revs)):undefined,slides:s.slides?s.slides.map(x=>[...x]):undefined,screens:s.screens?[...s.screens]:undefined}))
 const brief=empty?null:buildBrief({scenario,version:changedPreset?2:1,sources,at:changedPreset?'19 Dec 10:42':'18 Dec 11:40',fresh:false,changedS4:changedPreset})
 const prevBrief=changedPreset?buildBrief({scenario:'agreed',version:1,sources,at:'18 Dec 11:40',fresh:false,changedS4:false}):null
 const story=empty?null:changedPreset?buildStoryFromBrief(prevBrief,{by:'You',at:'18 Dec 11:45',stale:true}):buildStoryFromBrief(brief,{by:'You',at:'18 Dec 11:45',stale:false})
 const plan=empty?null:buildPlan({agreedAll:agreedPreset,changedContext:changedPreset,version:1})
 const prevPlan=changedPreset?buildPlan({agreedAll:true,changedContext:false,version:1}):null
 const items=empty?[]:[makeU12({answered:agreedPreset||changedPreset})]
 const workshopHistory=empty?[]:[
  {id:'hw-1',kind:'workshop',version:1,at:'17 Dec 16:45',by:'You',reason:'Initial materials gathered',sources:sources.filter(s=>['roadmap','board','flow','deck'].includes(s.id)).map(x=>({id:x.id,title:x.title,kindLabel:x.kindLabel||x.type,rev:x.rev||1,checked:!!x.checked,by:x.by||'',at:x.at||'',text:Array.isArray(x.text)?x.text.join(' '):String(x.text||'')}))},
  {id:'hw-2',kind:'workshop',version:2,at:'18 Dec 11:40',by:'You',reason:'Generate Brief v1',sources:sources.map(x=>({id:x.id,title:x.title,kindLabel:x.kindLabel||x.type,rev:x.rev||1,checked:!!x.checked,by:x.by||'',at:x.at||'',text:Array.isArray(x.text)?x.text.join(' '):String(x.text||'')}))},
 ]
 return {scenario,connected:!empty,idea:'',
  viewer:'You',
  sources,
  brief,
  briefVersion:empty?0:brief.version,
  story,
  plan,
  items,
  dates:{today:'Sat 19 Dec 2026',now:'19 Dec 10:42',briefDraft:changedPreset?'19 Dec 10:42':''},
  history:{
   brief:prevBrief?[{id:'hb-1',kind:'brief',version:1,at:'18 Dec 11:40',by:'You',changedSections:['s4'],changeKind:'Meaning',brief:prevBrief}]:[],
   plan:prevPlan?[{id:'hp-1',kind:'plan',version:1,at:'18 Dec 11:55',by:'Theo',reason:'§4 changed after agreement',changedDimensions:['context'],citedTexts:{s1:{n:1,title:'Summary',text:DEFAULT_TEXTS.s1},s4:{n:4,title:'User experience and flows',text:DEFAULT_TEXTS.s4}},plan:prevPlan}]:[],
   story:[],
   workshop:workshopHistory
  },
  product:{name:'Agent Board',line:'A shared board where people and their coding agents turn scattered material into a shared Brief and an agreed Plan. Agents draft and propose; people decide.'},
  epic:{title:'Planning pipeline',increment:'For you: find and act on every pending item',outcome:'A teammate who opens the Epic finds and acts on every item that needs them without help.'},
  people:[
   {name:'You',role:'Product lead',roleGroup:'Product'},
   {name:'Theo',role:'Engineering',roleGroup:'Engineering'},
   {name:'Kai',role:'Engineering',roleGroup:'Engineering'},
   {name:'Ines',role:'Product design',roleGroup:'Product'},
   {name:'Lena',role:'QA',roleGroup:'QA'}
  ],
  decision:{id:'D07',title:'One rule derives the list and the preview',chosen:'needsYou returns every item; the landing preview shows its first three',by:'Theo · Engineering, You · Product'}
 }
}
