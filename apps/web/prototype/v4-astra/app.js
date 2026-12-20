const app = document.querySelector('#app')
const dialog = document.querySelector('dialog')
const notice = document.querySelector('#notice')
const steps = ['Gather','Understand','Shape','Agree']
const paths = {
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  next: 'M9 5l7 7-7 7',
  tick: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M5 19 19 5',
  play: 'M6 4v16l13-8z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
  plus: 'M12 4v16M4 12h16',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 3l-4 18',
  screen: 'M3 4h18v16H3zM3 9h18M6 6.5h.3M9 6.5h.3',
  note: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6',
  flag: 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0',
  chat: 'M21 12a9 8 0 0 1-12 7l-6 2 2-5a9 8 0 1 1 16-4z',
  link: 'M9 15l6-6M7 10l-2 2a5 5 0 0 0 7 7l2-2m-4-10 2-2a5 5 0 0 1 7 7l-2 2',
  history: 'M3 5v6h6M3 11a9 9 0 1 1 2 7m7-11v5l4 2',
  fork: 'M5 20v-5q0-3 3-3h8q3 0 3-3V4m-4 4 4-4 4 4M5 15V4M1 8l4-4 4 4',
}
const icon = (name,size=17) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn = (act,label,cls='',attrs='') => `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${label}</button>`
const seg = (prefix,opts,val) => `<div class="seg">${opts.map(([key,name])=>btn(prefix+':'+key,name,'',`aria-pressed="${val===key}"`)).join('')}</div>`
const byId = id => record.sources.find(s=>s.id===id)
const topics = ['What happened','Why it happened','What should change','What counts']
const routes = {
  full: {name:'Open the full list',short:'Full list',why:'Keep the preview short. One click on For you reveals every action, including the approval.',cost:'A long list needs grouping.',limit:Infinity},
  ten: {name:'Raise the limit to ten',short:'First ten',why:'A larger preview is a small code change, but the next five actions still disappear.',cost:'Fails the handoff example.',limit:10},
  pages: {name:'Page through the list',short:'Five per page',why:'Keep each page small. All actions stay reachable, but Theo may stop after the first page.',cost:'Three pages to scan in this example.',limit:5}
}
function initial(){
  return {
    total:15, cap:3, approval:4, route:'full', unit:null, changed:false,
    sources:[
      {id:'run',type:'flag',title:'Handoff rehearsal',origin:'Theo · Engineering',path:'17 Dec · Epic walkthrough',topic:0,checked:'Theo',text:'Engineering could see 3 of 15 grouped actions. The short list gave no indication that anything else needed attention.'},
      {id:'board',type:'screen',title:'Epic board screenshot',origin:'Theo · Engineering',path:'docs/demo/v2-01-epic-board.png',topic:0,checked:'Theo',text:'The badge says “For you 3”. The preview shows three rows and no way to see a fourth.'},
      {id:'code',type:'code',title:'The three-item limit',origin:'Theo’s agent · Code finding',path:'packages/model/src/v2/rules/needs-you.ts:58 · 37a00c8',topic:1,checked:'Theo',text:'needsYou defaults to a maximum of three. EpicBoard uses the length of that preview for its badge. Questions are grouped by task, so a row may contain several actions.'},
      {id:'road',type:'note',title:'Implementation roadmap',origin:'You · Product',path:'docs/plan/implementation-roadmap.md',topic:3,checked:'You',text:'The handoff pilot calls for each outstanding action to count once, regardless of grouping. Does a question inside a task count separately?'},
      {id:'read',type:'code',title:'Mark as read was reverted',origin:'Theo’s agent · Code history',path:'Example history · #300 and #310',topic:null,checked:'',text:'Opening an item once cleared it. The team reverted that change because opening an approval does not answer it.'}
    ],
    history:[],extras:[],snapshots:[]
  }
}
let record = initial()
const fromHash = steps.findIndex(x=>x.toLowerCase()===location.hash.slice(1).toLowerCase())
let ui = {step:fromHash<0?1:fromHash,goal:false,ticket:4,source:'run',trial:'full',page:0,mode:'decide',choice:null,walk:'',query:'',feedback:''}
function unitOptions(){
  if(record.changed) return [
    {id:'unique',n:1,label:'Count it once',reason:'One answer clears both appearances.',test:2},
    {id:'appear',n:2,label:'Count both entries',reason:'The badge matches visible entries, even if one answer clears two.',test:3}]
  return [
    {id:'action',n:3,label:'Count questions',reason:'Every answer still owed is visible in the number.',test:2},
    {id:'row',n:1,label:'Count rows',reason:'The number matches the rows Theo scans, even when a row has several questions.',test:1}]
}
const question = () => record.changed?'One question appears in two groups. Does it count twice?':'One task has three questions. Does the badge go up by one or three?'
const test = () => record.changed?'One question appears twice and another appears once. How much do they add?':'Theo answers one of the three questions. What does the task add now?'
const status = () => !record.unit?'Open':!record.unit.applied?'Check the example':record.unit.mode==='defer'?'Deferred':record.unit.mode==='assume'?'Assumed':'Decided'
const count = () => Number(!record.unit?.applied)+record.extras.filter(q=>!q.answer).length
const summary = () => !record.unit?question():record.unit.mode==='defer'?'Leave the number off For you for this pilot.':`${record.unit.label} · +${record.unit.n} in the example`
const criterion = () => `All ${record.total} actions are reachable ${record.route==='pages'?'across pages of five':'in one list'}, including a plan approval behind the questions.`
const intro = (kind,label,title,body) => `<div class="eyebrow">${icon(kind)} ${label}</div><h1>${title}</h1><p class="lead">${body}</p>`
const cite = id => btn('source:'+id,icon(byId(id).type,15)+esc(byId(id).title),'cite')
function refs(topic,skip=''){
  return record.sources.filter(s=>s.topic===topic && s.id!==skip).map(s=>cite(s.id)).join(' ')
}
function header(){
  return `<header><div class="brand"><span class="sheets" aria-hidden="true"></span>Agent Board<span class="slash">/</span><span class="project">Planning pipeline</span></div>
  <nav aria-label="Planning">${steps.map((x,i)=>btn('go:'+i,`<span class="ordinal">${i+1}</span>${x}${i===3&&count()?`<span class="pending" aria-label="${count()} open">${count()}</span>`:''}`,'',i===ui.step?'aria-current="step"':'')).join('')}</nav>
  <div class="tools">${btn('demo',icon('play',15)+'Demo','outline')}${btn('history',icon('history',19),'iconbtn','aria-label="Plan history" title="Plan history"')}</div></header>`
}
function footer(){
  return `<footer><div>${btn('plan',icon('note')+(count()?'Draft plan':'Agreed plan'),'text')}<span>For you · Handoff pilot</span></div>
  ${ui.step<3?btn('go:'+(ui.step+1),['Read the story','Shape the plan','Check what’s unclear'][ui.step]+icon('arrow'),'primary'):btn('ask',icon('plus')+'Raise a question','outline')}</footer>`
}
function gap(){
  return `<section class="gap ${count()?'':'done'}"><span class="qmark">${count()?'?':icon('tick')}</span><div><strong>${count()?(record.unit?.applied?'Still unclear':record.unit?'For Theo to try':'Still unclear'):'Clear for the pilot'}</strong> 
  <span>${esc(record.unit?.applied?(record.extras.find(q=>!q.answer)?.text || summary()):record.unit?(record.unit.mode==='defer'?'Can the pilot work without a badge?':test()):question())}</span></div>
  ${btn('go:3',count()?'Work it out '+icon('next',14):'See agreement '+icon('next',14),'text')}</section>`
}
function ticket(i,visible,interactive){
  const approval=i===record.approval
  const name=(approval?'Plan approval':'Action '+i)+', '+(visible?'reachable':'hidden')
  const cut='M4 1h41l12 12v47a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z'
  const paper=`<svg viewBox="0 0 58 64" width="58" height="64" aria-hidden="true">
  <path class="paper" d="${cut}"/><path class="fold" d="M45 1v10q0 2 2 2h10"/>
  <text x="9" y="23">${String(i).padStart(2,'0')}</text>
  ${approval?'<path class="seal" d="M38 36h10v11H38zM40 41l2 2 4-5M10 37h20M10 45h14"/>':'<path class="line" d="M10 37h36M10 45h24"/>'}
  </svg>`
  const cls='ticket '+(visible?'visible':'')+(approval?' approval':'')
  return interactive?btn('ticket:'+i,paper,cls,`aria-label="${name}" aria-pressed="${ui.ticket===i}" title="${name}"`):`<span class="${cls}">${paper}</span>`
}
function papers(start,end,interactive=true){
  return `<div class="papers">${Array.from({length:record.total},(_,i)=>ticket(i+1,i>=start&&i<end,interactive)).join('')}</div>`
}
function story(){
  const r=record, approval=ui.ticket===r.approval, shown=ui.goal||ui.ticket<=r.cap
  return `<div class="spread story"><article>
  ${intro('book','For you  /  Project story','Twelve actions<br>went <em>unseen.</em>','Agent Board helps teams plan work with their coding agents. <b>For you</b> shows each teammate what needs a decision.')}
  <h2>Why now?</h2>
  <p>At the last handoff, Theo saw only ${r.cap} of ${r.total} actions. The preview stopped at three. A plan approval could sit just out of sight.</p>
  <div class="refs">${refs(0,'board')}${refs(1)}${btn('source:board','Screen','cite')}</div>
  <h2>What needs to change?</h2>
  <p>In the next pilot, Theo should find every action and respond where it lives, without asking for directions.</p>
  <div class="refs">${refs(2)}</div>
  </article>
  <section class="sheet">
    <div class="sheethead"><b>Theo’s view</b>${seg('view',[['now','Rehearsal'],['goal','Goal']],ui.goal?'goal':'now')}</div>
    <div class="plot">
      <div class="measure"><span><b>${ui.goal?r.total:r.cap}</b> of ${r.total} reachable</span><span>${ui.goal?'Pilot target':'17 Dec · Observed'}</span></div>
      ${papers(0,ui.goal?r.total:r.cap)}
    </div>
    <div class="annotation"><span class="itemno">${String(ui.ticket).padStart(2,'0')}</span><div><b>${approval?'Plan approval':('Action '+ui.ticket)} · ${shown?'Reachable':'Hidden'}</b><p>${ui.goal?(approval?'Open the plan directly to give a decision.':'Open this action in context. Reading it leaves it pending.'):shown?'One of the three items Theo could see.':approval?'An example of what could fall after the cutoff.':'The preview ends before this action.'}</p></div>
    ${btn(ui.goal?'view:now':'view:goal',ui.goal?'See rehearsal':'Try the goal '+icon('arrow',15),'text')}</div>
  </section></div>
  <div class="hypothesis"><b>Assumption</b> A complete list will be enough for a first-time visitor. Lena will test that in the pilot. ${btn('apply','Try a handoff','text')}</div>
  ${gap()}`
}

function matches(s){
  return [s.title,s.origin,s.text,s.path].join(' ').toLowerCase().includes(ui.query.toLowerCase().trim())
}
function sourceRows(){
  const found=record.sources.filter(matches)
  return found.map(s=>btn('pick:'+s.id,`<span class="sourceicon">${icon(s.type,20)}</span><span><b>${esc(s.title)}</b><small>${esc(s.origin)}</small></span><span class="check ${s.checked?'':'unchecked'}">${s.checked?icon('tick',14)+'Checked':'Unchecked'}</span>`,'source',`aria-pressed="${ui.source===s.id}"`)).join('')||'<p>No matches. Try “preview” or bring a note.</p>'
}
function sourceBody(s){
  return `<div class="eyebrow">${icon(s.type)} ${esc(s.origin)}</div>
    <h2>${esc(s.title)}</h2>
    <small class="path">${esc(s.path)}</small>
    ${s.id==='board'?'<figure><img width="640" height="340" src="../captures/ab-epic-board.png" alt="Agent Board with a For you badge showing 3"><figcaption>Agent Board screen · demo data · captured 15 Dec (f8a6fdc)</figcaption></figure>':''}
    ${s.id==='run'?`<div class="strip" aria-label="3 of 15 visible">${Array.from({length:record.total},(_,i)=>`<i class="${i<record.cap?'ink':''}"></i>`).join('')}</div>`:''}
    <p>${esc(s.text)}</p>
    <div class="context">${s.checked?icon('tick')+' Checked by '+s.checked:'Unchecked · Verify before using as evidence'}</div>
    ${s.topic!==null?`<div class="connection">${icon('link')} ${topics[s.topic]} ${btn('go:'+(s.topic===3?3:1),'See in context '+icon('next',14),'text')}</div>`:''}`
}
function preview(){
  const s=byId(ui.source)
  if(!s||!matches(s)) return '<p>Choose a result to inspect its origin.</p>'
  return `${sourceBody(s)}${!s.checked?btn('check:'+s.id,'I checked the source','primary'):s.topic===null?`<form id="connect"><label>Which part does this support?<select name="topic">${topics.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label><button class="primary">Link evidence</button></form>`:''}`
}
function gather(){
  return `${intro('search','For you  /  Sources','What do we already have?','Search the project first. Check a source before using it to support the story.')}
    <div class="spread gather"><section><div class="searchbar"><label>${icon('search')}<input type="search" aria-label="Search project sources" placeholder="Search notes, screens and code" value="${esc(ui.query)}"></label>${btn('note',icon('plus')+'Add note','outline')}</div>
    <div id="results">${sourceRows()}</div></section>
    <section class="sheet evidence" id="preview">${preview()}</section></div>`
}
function shape(){
  const route=routes[ui.trial],active=ui.trial===record.route, paged=ui.trial==='pages'
  const start=ui.page*5,end=Math.min(record.total,start+route.limit)
  return `${intro('fork','For you  /  Draft a path','How should Theo reach all 15?','Try each approach against the rehearsal. Only your chosen path goes into the plan.')}
  <div class="spread shape"><section>
  ${Object.entries(routes).map(([id,r])=>btn('trial:'+id,`<span class="radio"></span><span><b>${r.name}</b>${record.route===id?'<strong>In the plan</strong>':''}<small>${r.why}</small></span>`,'route',`aria-pressed="${ui.trial===id}"`)).join('')}
  <div class="choice">${active?btn('plan','Read the plan '+icon('next',14),'text'):ui.trial==='ten'?'<b>Five actions would be out of reach.</b>':btn('savepath','Use this path','primary')}
  ${btn('scope','Scope & decisions','text')}</div></section>
  <section class="sheet simulator"><div class="sheethead"><b>${route.short}</b><span>${paged?'Page '+(ui.page+1)+' of 3':end+' of '+record.total+' reachable'}</span></div>
  <div class="plot">${papers(start,end,false)}</div>
  <div class="annotation"><div><b>${end===10&&!paged?'Misses the target':paged?'All 15 across three pages':'All 15 in one place'}</b><p>${route.cost}</p></div>
  ${paged?seg('page',[[0,'1'],[1,'2'],[2,'3']],ui.page):''}</div></section></div>
  <div class="hypothesis"><b>Success test</b> Lena asks a new teammate to find the approval and act on it without a hint.</div>${gap()}`
}
function historyRow(h){return `<li><b>${esc(h.by)}</b><p>${esc(h.text)}</p></li>`}
function scope(){
  return `<h3>In the pilot</h3><p>${criterion()} Open each action where it lives. ${record.unit?.mode==='defer'?'Use a plain For you link.':'Make the badge total explainable.'}</p>
  <h3>Outside the pilot</h3><p>Push, email, read receipts and new roles. ${record.unit?.mode==='defer'?'Badge totals wait for the next pilot.':''}</p>
  <h3>Why this path?</h3><p><b>${routes[record.route].name}.</b> ${routes[record.route].why}</p>
  <ul>${Object.entries(routes).filter(([id])=>id!==record.route).map(([,r])=>`<li><b>${r.name}</b> · ${r.cost}</li>`).join('')}</ul>
  <h3>Reading leaves it pending</h3><p>You chose to clear items only after a response. Marking them read could hide an unanswered request.</p>
  <h3>For you opens the list</h3><p>Ines and Kai ruled out jumping to the first item. It hid every other choice.</p>`
}
function plan(){
  return `<p>Planning pipeline · For you · Next handoff pilot</p>
    <h3>Outcome</h3><p>A teammate finds every pending action and responds without help. Theo saw only ${record.cap} of ${record.total} at rehearsal.</p>
    ${scope()}
    <h3>How we’ll know</h3><p>All ${record.total} reachable. Opening the approval takes Theo straight to the decision. Reading it leaves it on the list. Lena observes whether a newcomer succeeds unaided.</p>
    <h3>Badge · ${status()}</h3><p>${record.changed&&record.unit?.mode!=='defer'?'Each question counts as an action. ':''}${question()} ${record.unit?summary()+' '+unitDetail():''}</p>
    ${record.unit&&record.unit.mode!=='defer'?'<p>Alternative considered: '+unitOptions().find(o=>o.id!==record.unit.id).label.toLowerCase()+'. '+unitOptions().find(o=>o.id!==record.unit.id).reason+'</p>':''}
    ${record.extras.map(q=>`<h3>${esc(q.text)}</h3><p>${esc(q.answer||'Still open')}</p>`).join('')}
    <h3>What we’re assuming</h3><p>The complete list gives newcomers enough direction. Lena will check during the pilot.</p>`
}
function unitDetail(){
  const u=record.unit
  return u?`${u.reason} ${u.mode==='assume'?u.owner+' will check this '+esc(u.trigger)+'.':''} ${u.applied?'Theo’s example: '+(u.mode==='defer'?'the link still opens every action.':test()+' +'+u.test+'.'):'Theo still needs to try it.'}`:''
}
function example(){
  return `<div class="example"><div class="sketch">
    ${record.changed?'<div><b>Reviews</b><span>Question A</span></div><div><b>Questions</b><span>Question A</span></div>':'<div><b>One task</b><span>Question A</span><span>Question B</span><span>Question C</span></div>'}
    </div><svg aria-hidden="true" viewBox="0 0 88 92" width="88" height="92">
    <path stroke="currentColor" stroke-width="1.5" fill="none" d="${record.changed?'M0 14 C35 14 22 46 50 46M0 78 C35 78 22 46 50 46':'M0 9 C35 9 22 46 50 46M0 83 C35 83 22 46 50 46M0 46H50'}M50 46h34m-6-5 6 5-6 5"/></svg>
    <div class="badge">For you ${record.unit?.mode==='defer'?'':`<b>${record.unit?'+'+record.unit.n:'?'}</b>`}</div></div>`
}
function settle(){
  const u=record.unit
  if(u&&!u.applied) return `<div class="eyebrow">Theo · Engineering simulation</div><h2>${u.mode==='defer'?'Without a count, what opens from For you?':test()}</h2>
    <p>Product chose “${u.mode==='defer'?'hide the number':u.label.toLowerCase()}”. What would you expect in this case?</p>
    <div class="choices">${(u.mode==='defer'?['All actions','First action only']:record.changed?[1,2,3]:[0,1,2]).map(n=>btn('answer:'+n,typeof n==='number'?'+'+n:n,'outline')).join('')}</div>
    <p role="status" class="warn">${ui.feedback}</p>${btn('reopen','Revisit Product’s choice','text')}`
  if(u) return `<div class="eyebrow">${icon('tick')} ${status()}</div><h2>${summary()}</h2><p>${unitDetail()}</p>${btn('reopen','Reopen question','text')}${!count()&&u.id==='action'&&u.mode==='decide'?btn('arrive','Demo: a change arrives','outline arrive'):''}`
  const choice=unitOptions().find(o=>o.id===ui.choice)
  return `<div class="sheethead"><b>You · Product</b>${seg('mode',[['decide','Decide'],['assume','Assume'],['defer','Defer']],ui.mode)}</div>
  <form id="resolve">${ui.mode==='defer'?'<h2>Leave the number out?</h2><p>Keep the full list behind a plain For you link. Product will revisit the number after the pilot. This removes the disputed promise from scope.</p>':
  unitOptions().map(o=>btn('option:'+o.id,`<span class="number">+${o.n}</span><span><b>${o.label}</b><small>${o.reason}</small></span>`,'option',`aria-pressed="${ui.choice===o.id}"`)).join('')+
  (ui.mode==='assume'?'<div class="fields"><label>Owner<select name="owner"><option>Lena</option><option>Theo</option><option>You</option></select></label><label>When to check<input name="trigger" required pattern=".*\\S.*" value="at the next handoff"></label></div>':'')}
  <button class="primary" ${choice||ui.mode==='defer'?'':'disabled'}>Try as Theo ${icon('arrow')}</button></form>`
}
function agree(){
  const r=record, u=r.unit, clear=u?.applied
  return `${r.changed?`<div class="change">${icon('history')} <div><b>Lena found a duplicate in the pilot.</b> ${clear?'The team checked the revised rule.':'Only the count needs another look.'} The list and opening behavior still hold.</div>${btn('history','Earlier plan','text')}</div>`:''}
    <div class="spread agree"><section>
    ${intro('chat','For you  /  '+(clear?'Badge rule':'Unclear to Theo'),question(),r.changed?'The same question now appears under Reviews and Questions. One answer clears both copies.':'Theo sees one row. Product sees three answers owed. Both readings fit “count every item”.')}
    ${example()}<div class="refs">${refs(3)}</div></section>
    <section class="sheet resolve">${settle()}</section></div>
    ${r.extras.map((q,i)=>`<section class="gap ${q.answer?'done':''}"><span class="qmark">${q.answer?icon('tick'):'?'}</span><div><b>${esc(q.text)}</b><small>${esc(q.answer||q.area+' · Needs an answer')}</small></div>${btn('extra:'+i,q.answer?'Revisit':'Resolve','text')}</section>`).join('')}
    <div class="contract"><div class="sheethead"><h2>${count()?count()+' open question'+(count()===1?'':'s')+' before the pilot':'Clear for the next handoff'}</h2>${btn('plan','View '+(count()?'draft':'agreed')+' plan '+icon('next',15),'text')}</div>
    <div class="terms">${btn('scope','<b>Reach</b><small>'+routes[r.route].short+' · All 15 reachable</small>')}${btn('scope','<b>Respond</b><small>Reading keeps the action open</small>')}${btn('plan',`<b>Badge · ${status()}</b><small>${summary()}</small>`,clear?'':'unresolved')}</div></div>`
}

function show(title,html){
  dialog.innerHTML=`<div class="sheethead"><h2 id="dialog-title">${title}</h2>${btn('close',icon('close',20),'iconbtn','aria-label="Close"')}</div>${html}`
  if(!dialog.open)dialog.showModal()
}
function demo(){
  show('Try a scenario',`<p>Each script starts a fresh example. Changes stay in this tab until you reload or start again.</p>
  ${btn('start:join','<b>A newcomer joins</b><small>Find the missing approval and explain what should happen.</small>','menu')}
  ${btn('start:change','<b>A change arrives</b><small>Start from an agreed pilot. Lena finds the same question twice.</small>','menu')}
  ${btn('start:reset','Reset prototype','text')}`)
}
function guide(){
  if(!ui.walk)return ''
  const lines={
    join:'You just joined Engineering. Try the goal and open the example approval, number 04.',
    found:'You found the approval. Can you explain what happens when Theo reads it?',
    change:'Lena found a duplicate. Compare the earlier plan, choose a rule as Product, then apply it as Theo.',
    finish:'The badge example is settled. Check the plan history to see what stayed the same.'
  }
  return `<aside><b>Demo</b><span>${lines[ui.walk]}</span>${ui.walk==='found'?btn('apply','Explain it','text'):ui.walk==='finish'?btn('history','Plan history','text'):btn('go:'+(ui.walk==='join'?1:3),'Return to example','text')}${btn('stop',icon('close'),'iconbtn','aria-label="End demo"')}</aside>`
}
function log(by,text){record.history.unshift({by,text})}
function snapshot(){
  if(!count())record.snapshots.unshift(plan())
}
function start(scenario){
  record=initial()
  Object.assign(ui,{walk:scenario==='reset'?'':scenario,mode:'decide',choice:null,goal:false,ticket:4,trial:'full',page:0,query:'',source:'run',feedback:''})
  if(scenario==='change'){
    record.unit={...unitOptions()[0],mode:'decide',applied:true}
    log('You and Theo','Each question counts once. After one answer the task adds two.')
    snapshot()
    return arrive()
  }
  go(1)
}
function arrive(){
  record.changed=true
  record.unit=null
  record.sources.unshift({id:'duplicate',title:'Duplicate question',type:'note',origin:'Lena · QA',path:'Pilot replay · Demo change',text:'One question appeared in two groups. One answer cleared both copies.',topic:3,checked:'Lena'})
  log('Lena','A question appears in two groups. Recheck the badge rule only.')
  Object.assign(ui,{walk:'change',choice:null,mode:'decide',feedback:''})
  go(3)
}
let timeout
function notify(msg){
  notice.textContent=msg
  clearTimeout(timeout)
  timeout=setTimeout(()=>notice.textContent='',3500)
}
function render(){
  const focus=document.activeElement?.dataset?.act
  app.innerHTML=header()+`<main>${guide()}${[gather,story,shape,agree][ui.step]()} ${footer()}</main>`
  if(focus)Array.from(app.querySelectorAll('button')).find(b=>b.dataset.act===focus)?.focus({preventScroll:true})
}
function go(i){
  ui.step=i
  if(i===2){ui.trial=record.route;ui.page=0}
  history.replaceState(null,'','#'+steps[i].toLowerCase())
  render()
  window.scrollTo(0,0)
  const h=app.querySelector('h1')
  h.tabIndex=-1
  h.focus({preventScroll:true})
}
function extraForm(i){
  const q=record.extras[i]
  show('Resolve the question',`<p>${esc(q.text)}</p><form id="extra" data-index="${i}">
  <label>${esc(q.area)} · Record the outcome<select name="kind"><option>Decision</option><option>Assumption</option><option>Deferred</option></select></label>
  <label>Who owns this?<select name="owner"><option>You</option><option>Theo</option><option>Lena</option><option>Ines</option></select></label>
  <label>What will happen and why? Include a check or a return date for anything left open.<textarea name="answer" required minlength="5"></textarea></label>
  <button class="primary">Record outcome</button></form>`)
}
function explain(){
  show('Try a handoff',`<p>Theo opens a plan approval and closes it without responding. Where should it be on his next visit?</p>
    ${btn('explain:yes','In For you, because he still owes a decision','menu')}
    ${btn('explain:no','Gone from For you, because he read it','menu')}
    <p id="hint" role="status"></p>`)
}
function act(name,value){
  const r=record
  if(name==='explain'&&value==='no'){
    dialog.querySelector('#hint').textContent='That would hide a decision again. Think about what still needs a response.'
    return
  }
  if(dialog.open)dialog.close()
  switch(name){
    case 'close':return
    case 'go':return go(+value)
    case 'demo':return demo()
    case 'arrive':return arrive()
    case 'start':return start(value)
    case 'stop':ui.walk='';break
    case 'history':return show('Plan history',`<p>${count()?'Working draft':'Agreed for the pilot'} · ${r.snapshots.length} agreed versions</p>
      ${r.snapshots.map((html,i)=>`<details><summary>Agreed plan · v${r.snapshots.length-i}</summary>${html}</details>`).join('')}
      <ol>${r.history.map(historyRow).join('')}<li>Handoff rehearsal · 17 Dec<p>${byId('run').text}</p></li></ol>`)
    case 'plan':return show(count()?'Draft Plan Contract':'Agreed Plan Contract',plan()+btn('go:3',count()?'Work out the gaps':'Review agreement','primary'))
    case 'scope':return show('Scope & decisions',scope())
    case 'apply':return explain()
    case 'explain':
      ui.walk=''
      render()
      return show('The decision is still waiting',`<p>Reading the approval changes nothing. Theo should find it again without help, even when it falls outside the preview.</p>${btn('go:2','See how it works','primary')}`)
    case 'view':ui.goal=value==='goal';break
    case 'ticket':
      ui.ticket=+value
      if(ui.walk==='join'&&ui.goal&&ui.ticket===r.approval)ui.walk='found'
      break
    case 'source':return show('Source',sourceBody(byId(value))+btn('inspect:'+value,'Inspect in Gather','outline'))
    case 'inspect':ui.source=value;ui.query='';return go(0)
    case 'pick':ui.source=value;break
    case 'check':byId(value).checked='You';notify('Checked by you. Choose where this evidence belongs.');break
    case 'note':return show('Bring a source',`<form id="note"><label>Title<input name="title" required maxlength="70"></label><label>Origin or link<input name="origin" required maxlength="130" placeholder="Meeting, document, screen or URL"></label><label>What did you see or hear?<textarea name="body" required></textarea></label><button class="primary">Add unchecked note</button></form>`)
    case 'trial':ui.trial=value;ui.page=0;break
    case 'page':ui.page=+value;break
    case 'savepath':{
      const previous=routes[r.route].short
      r.route=ui.trial
      r.extras=r.extras.filter(q=>!q.route)
      r.extras.push({route:true,text:r.route==='pages'?'How will Theo know another page is waiting?':'How will Theo spot approvals in a long list?',area:'Engineering'})
      log('You',previous+' → '+routes[r.route].short+'. '+routes[r.route].why)
      notify('Path updated. Only reach needs another look.')
      break
    }
    case 'mode':ui.mode=value;break
    case 'option':ui.choice=value;break
    case 'answer':{
      const correct=r.unit.mode==='defer'?value==='All actions':+value===r.unit.test
      if(!correct){
        ui.feedback='That gives a different result. '+r.unit.reason+' Try again or revisit the choice.'
        break
      }
      r.unit.applied=true
      log('Theo',testForHistory())
      snapshot()
      if(ui.walk==='change')ui.walk='finish'
      notify(count()?'Badge settled. Other questions remain.':'Clear for the pilot. Agreed plan saved.')
      break
    }
    case 'reopen':
      log('You','Reopened the badge rule. Previous choice: '+summary())
      r.unit=null;ui.choice=null;ui.feedback='';ui.mode='decide'
      if(ui.walk==='finish')ui.walk='change'
      break
    case 'ask':return show('What’s still unclear?',`<form id="ask"><label>Question<textarea name="question" required minlength="4"></textarea></label><label>Who can explain it?<select name="area"><option>Engineering</option><option>Product</option><option>Design</option><option>QA</option></select></label><button class="primary">Raise question</button></form>`)
    case 'extra':return extraForm(+value)
  }
  render()
}
function testForHistory(){
  return record.unit.mode==='defer'?'The plain link opens all actions.':test()+' +'+record.unit.test
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-act]')
  if(button)act(...button.dataset.act.split(':'))
  if(event.target===dialog && !dialog.matches(':hover'))dialog.close()
})
document.addEventListener('input',e=>{
  if(e.target.type!=='search')return
  ui.query=e.target.value
  ui.source=record.sources.find(matches)?.id
  document.querySelector('#results').innerHTML=sourceRows()
  document.querySelector('#preview').innerHTML=preview()
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target, r=record
  const f=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,v.trim()]))
  if(Object.values(f).some(v=>!v)){
    const field=Array.from(form.elements).find(el=>el.name&&!el.value.trim())
    field.setCustomValidity('Enter some text.')
    field.reportValidity()
    field.oninput=()=>field.setCustomValidity('')
    return
  }
  if(dialog.open)dialog.close()
  switch(form.id){
    case 'note':
      ui.source='note'+r.sources.length;ui.query=''
      r.sources.unshift({id:ui.source,title:f.title,type:'note',origin:'You · Note',text:f.body,path:f.origin,checked:'',topic:null})
      break
    case 'connect':
      byId(ui.source).topic=+f.topic
      notify('Evidence linked to “'+topics[f.topic]+'”.')
      break
    case 'resolve':{
      const picked=ui.mode==='defer'?{reason:'The full list works without a number. Product will revisit it after the pilot.'}:unitOptions().find(o=>o.id===ui.choice)
      r.unit={...picked,...f,mode:ui.mode,applied:false}
      ui.feedback=''
      log('You',ui.mode+' · '+summary()+' '+picked.reason+(f.owner?' '+f.owner+' to verify '+f.trigger:''))
      break
    }
    case 'ask':
      r.extras.push({area:f.area,text:f.question})
      log('You',f.question)
      break
    case 'extra':{
      const q=r.extras[form.dataset.index]
      q.answer=f.kind+' · '+f.owner+' · '+f.answer
      log('You',q.text+' '+q.answer)
      snapshot()
      break
    }
  }
  render()
})
render()
