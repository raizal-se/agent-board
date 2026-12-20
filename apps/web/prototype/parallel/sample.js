// Agent Board dogfoods itself: the Planning pipeline Epic and its "For you" orientation increment.
// CASE.md is the fact sheet behind every value here. Items marked illustrative there (PR numbers,
// release tags, deploys, dates after 18 Dec 2026) are a projection, not repository history.
export const pages=['story','workshop','brief','plan','tasks','features','evolution','presentation']
export const names=['Story','Workshop','Brief','Plan map','Task map','Feature map','Evolution','Presentation']
export const label=p=>names[pages.indexOf(p)]

const SOURCES=[
 {id:'roadmap',type:'Planning doc',by:'You',path:'docs/plan/implementation-roadmap.md',title:'Handoff pilot · Implementation roadmap',text:'An engineer opens the board, sees a short list of questions and cannot tell whether a plan approval also needs attention. Verify that the badge counts outstanding actions once each, regardless of grouping, preview limits or read state.'},
 {id:'board',type:'Screenshot',by:'Theo',path:'docs/demo/v2-01-epic-board.png',capture:'ab-epic-board',title:'Epic board · For you 3',text:'The badge reads For you 3 and Needs you lists three rows. Nothing on screen says whether more items, such as a plan approval, are waiting.'},
 {id:'finding',type:'Agent finding',by:'Theo’s agent',path:'packages/model/src/v2/rules/needs-you.ts',title:'Where the preview hides items · Agent finding',text:'Code fact: needsYou returns at most three items (max ?? 3, line 58) and EpicBoard passes needs.length as the badge count (line 138 at 37a00c8). Questions are grouped per task. Recommendation: derive the full list once and count each action. Unverified: what Product means by “one action”.'}]

// [id, title, owner, prs, phase, depends on, roadmap ref, status by scenario {planning, delivery}]
const TASKS=[
 ['OR-1','Derive the full action list once','Theo',[301],'P1',[],'Extends T1.3',{planning:'Ready to start',delivery:'Live in production'}],
 ['OR-2','Open For you as a complete list','Kai',[304],'P1',['OR-1'],'Extends T1.3',{planning:'Waiting on OR-1',delivery:'Live in production'}],
 ['OR-3','Open each item at its object','Kai',[305,306],'P2',['OR-2'],'Extends T1.3 · T2.1',{planning:'Waiting on OR-2',delivery:'Partly deployed'}],
 ['OR-4','Badge counts the agreed unit','Theo',[311],'P3',['OR-1'],'New · needs U12',{planning:'Blocked by U12',delivery:'Blocked by U12'}],
 ['OR-5','Invite a missing approver from the list','Ines',[313],'P2',['OR-2'],'Extends T1.3',{planning:'In review',delivery:'In review'}],
 ['OR-6','Second role sees only its actions','Lena',[],'P3',['OR-3','OR-4'],'Feeds T6.1',{planning:'Waiting on OR-4',delivery:'In progress'}]]

export function sample(scenario='delivery'){
 const empty=scenario==='empty',delivery=scenario==='delivery'
 return {scenario,connected:!empty,idea:'',
  // viewer: whose work the app shows (CASE.md §0 rule 5). Views read (state.viewer || 'You').
  viewer:'You',
  sources:empty?[]:SOURCES.map(s=>({...s})),
  briefVersion:empty?0:delivery?2:1,published:empty?0:1,
  // Shared date strings (CASE.md §0 rule 3, §10 timeline). Today is Sat 19 Dec 2026; later dates are Planned.
  dates:{today:'Sat 19 Dec 2026',now:'19 Dec 10:42',briefPublished:empty?'':'18 Dec 11:40',briefDraft:delivery?'19 Dec 10:42':'',
   baseline:'18 Dec',release:delivery?'19 Dec 09:10':'',hotfix:delivery?'19 Dec 09:55':'',rcFailed:delivery?'19 Dec 10:20':'',candidate:delivery?'Planned · 22 Dec':''},
  // expiry: the chosen For-you badge counting unit (U12), '' until proposed. agreed: U12 confirmed by Product and Engineering.
  expiry:'',agreed:false,
  // Shared planning facts (one copy, every view reads these). planLink: the suggested dependency OR-5 → OR-6,
  // {state:''|'confirmed'|'rejected',by,at}; only Engineering confirms or rejects it. committed: task numbers committed
  // to execution (every existing task once delivery has started). commitRecord: {product,engineering,tasks} once signed.
  // briefReviews ({Name:[sections still to review]}) is written by Brief and stays unset until Brief mounts.
  planLink:{state:''},committed:delivery?TASKS.map(t=>+t[0].slice(3)):[],commitRecord:null,
  // labelReviewed: someone classified the "Open brief" → "Plan review" label change (feature plan-review-label).
  labelReviewed:false,
  baseline:'v2.6.0',release:'v2.7.0',candidate:'v2.7.1-rc.1',
  tasks:TASKS.map(([id,title,owner,prs,phase,after,ref,status])=>({id,title,owner,prs:[...prs],phase,after:[...after],ref,
   status:empty?'Not proposed':status[scenario]})),
  // Additive context shared by every view. See CASE.md for the full record.
  product:{name:'Agent Board',line:'A shared board where people and their coding agents turn an idea into an agreed plan, executable tasks and traceable delivery. Agents write, people decide.'},
  epic:{title:'Planning pipeline',increment:'For you: find and act on every pending item',outcome:'A teammate who opens the Epic finds and acts on every item that needs them without help.'},
  people:[['You','Product lead'],['Theo','Engineering'],['Kai','Engineering'],['Ines','Product design'],['Lena','QA and release']].map(([name,role])=>({name,role})),
  question:{id:'count',code:'U12',title:'What does the For-you badge count?',owner:'You · Product',confirms:'Theo · Engineering',blocks:'OR-4',
   options:['Each action once','Each row once','Blocking actions only'],recommended:'Each action once'},
  decision:{id:'D07',title:'One rule derives the list and the preview',chosen:'needsYou returns every item; the landing preview shows its first three',by:'Theo · Engineering, You · Product'},
  phases:[{id:'P1',title:'One complete list',result:'Every action that needs the viewer is reachable from For you.'},
   {id:'P2',title:'Act where it lives',result:'Each item opens its object; a missing approver can be invited.'},
   {id:'P3',title:'A number you can trust',result:'The badge shows the agreed unit for each role.'}]}
}
