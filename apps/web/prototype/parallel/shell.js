import {pages,label,sample} from './sample.js'
import {icon,esc,canvas} from './ui.js'

const $=id=>document.getElementById(id)
const rail=$('rail'),topbar=$('top'),view=$('view'),dialog=$('dialog')
const mobile=matchMedia('(max-width: 760px)')
let state=sample(),local={},jobs=[],controller,page,id='',timer,selectedTab='Needs action'
let collapsed=false
const scroll=new Map()
const capture=key=>'../captures/'+key+'.png'
const route=(p,k='')=>'#'+p+(k?'/'+encodeURIComponent(k):'')
const btn=(cmd,symbol,title,text='')=>`<button type="button" data-shell="${cmd}" title="${esc(title)}" aria-label="${esc(title)}">${icon(symbol)}${text}</button>`
const FOCUS_HINT='Press Esc to exit focus mode'
// Focus rule: never leave focus on <body>. Return it to the control that triggered the change,
// or its re-rendered twin (same data-shell/data-name), else the view's first heading.
let trigger=null
const lost=()=>{const a=document.activeElement;return !a||a===document.body||!a.isConnected}
// Re-rendered twin of a removed control: same data-shell, id, aria-label, or tag + text.
function twin(el){
 if(!el)return null
 if(el.isConnected)return el
 const ok=n=>!n.disabled&&n.getClientRects().length&&!dialog.contains(n)
 const cmd=el.dataset?.shell
 if(cmd)return [...document.querySelectorAll(`[data-shell="${CSS.escape(cmd)}"]`)].find(n=>(n.dataset.name||'')===(el.dataset.name||'')&&ok(n))||null
 if(el.id){const n=document.getElementById(el.id);if(n&&ok(n))return n}
 const name=el.getAttribute?.('aria-label'),text=el.textContent.trim()
 return [...view.querySelectorAll(el.tagName)].find(n=>ok(n)&&(name?n.getAttribute('aria-label')===name:text&&n.textContent.trim()===text))||null
}
// Safety net: when the focused control is removed by a re-render (shell chrome or a view), move focus on.
let lastFocus=null
document.addEventListener('focusin',e=>{if(!dialog.contains(e.target))lastFocus=e.target})
setInterval(()=>{if(lastFocus&&!lastFocus.isConnected&&lost()&&!dialog.open){const t=twin(lastFocus);lastFocus=null;if(t)t.focus({preventScroll:true});else focusView()}},200)
function focusView(){
 const root=view.firstElementChild;if(!root)return
 const h=root.querySelector('h1')||root.querySelector('h2')||root
 if(!h.hasAttribute('tabindex'))h.tabIndex=-1
 h.focus({preventScroll:true})
}
function restoreFocus(el=trigger){
 requestAnimationFrame(()=>{if(!lost()||dialog.open)return;const t=twin(el);if(t&&!dialog.contains(t))t.focus({preventScroll:true});else focusView()})
}
function toast(message){
 $('toast').textContent=message
 clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)
 restoreFocus()
}
function fullscreen(on){
 const was=document.body.classList.contains('ux-full')
 document.body.classList.toggle('ux-full',!!on)
 $('ux-exit-full')?.remove()
 // Presentation draws its own "Exit (Esc)" control, so the shared pill would duplicate it.
 if(on&&page!=='presentation'){const b=document.createElement('button');b.id='ux-exit-full';b.type='button';b.dataset.shell='exitfull';b.innerHTML=icon('close')+'<span>Exit focus</span>';document.body.append(b)}
 if(was&&!on&&$('toast').textContent===FOCUS_HINT){clearTimeout(timer);$('toast').textContent=''}
}
function close(){
 if(dialog.open)dialog.close()
 document.body.classList.remove('nav-open')
}
function trace(){return history.state?.trace||[]}
function go(p,k=''){
 if(!pages.includes(p))return
 close()
 if(location.hash!==route(p,k)){
  history.pushState({trace:[...trace(),{page,id}],key:crypto.randomUUID()},'',route(p,k))
 }
 render()
}
const parent=p=>p==='brief'?'workshop':p==='story'?'':'story'
function back(){if(trace().length)history.back();else if(parent(page))go(parent(page))}
function update(patch){
 // Losing the agent interrupts every running job (same path as Workshop's "Simulate lost connection"):
 // views hear connected:false on uxchange and keep the request for Retry; the shell stops counting the job.
 if(patch.connected===false&&state.connected)jobs.forEach(j=>{if(j.status==='Working')j.status='Interrupted · request kept'})
 // A regenerated draft resets review progress (brief/index.js syncVersion); drop the old draft's list
 // so For you falls back to the seed until Brief writes the new one.
 if('briefVersion' in patch&&patch.briefVersion!==state.briefVersion&&!('briefReviews' in patch))delete state.briefReviews
 Object.assign(state,patch)
 if('briefVersion' in patch)jobs.forEach(j=>{if(j.brief&&j.made==null&&state.briefVersion>j.start)j.made=state.briefVersion})
 chrome()
 window.dispatchEvent(new CustomEvent('uxchange',{detail:patch}))
}
// Story keeps Theo's agent's section proposals in its own local; until Story has mounted, use the seeded set.
const SEEDED_PROPOSALS=['product:progress','v2.7.0:progress']
function proposals(){
 if(state.scenario!=='delivery')return []
 const live=local.story?.proposals
 return (live?Object.keys(live):SEEDED_PROPOSALS).map(k=>{
  const [scope,section]=k.split(':'),author=live?.[k]?.author||'Theo’s agent'
  return ['story',scope==='product'?'':scope,author+' · Story proposal',(scope==='product'?'Product Story':'Version Story '+scope)+' · '+section[0].toUpperCase()+section.slice(1)+' section']
 })
}
const waitingOnTheo=()=>state.scenario!=='empty'&&!!state.expiry&&!state.agreed
const viewer=()=>state.viewer||'You'
const roleOf=name=>(state.people||[]).find(p=>p.name===name)?.role||''
// Brief owns review progress and writes state.briefReviews {Name:[sections still to review]}.
// Until Brief has mounted, use Brief's own seed: a copy of brief/index.js REVIEWERS, per section
// [name, required, reviewed in the seeded delivery draft]. Any other draft starts with every review pending.
const BRIEF_SEED=[[['You',1,1],['Theo',1,1]],[['You',1,1],['Theo',1,1]],[['You',1,1],['Ines',0,1]],[['Ines',1,1],['Kai',1,1]],[['You',1,1],['Theo',1,1]],[['Lena',1,0],['Theo',1,1]],[['Theo',1,1],['Lena',0,0]],[['You',1,1],['Theo',1,0]],[['Lena',1,0]]]
function briefToReview(who){
 if(state.briefReviews)return state.briefReviews[who]||[]
 const seeded=state.scenario==='delivery'&&state.briefVersion===2
 return BRIEF_SEED.flatMap((rs,i)=>rs.some(([n,,done])=>n===who&&!(seeded&&done))?[i+1]:[])
}
function taskStatus(tid){
 const t=state.tasks.find(t=>t.id===tid)
 if(!t)return ''
 return tid==='OR-4'&&state.agreed?'Ready to start':t.status
}
// For you per viewer (CASE.md §0 rule 5). Every list is computed from shared state so it agrees with Task map and Evolution.
function forYou(who=viewer()){
 const g={Decisions:[],Reviews:[],Tasks:[],Questions:[],'Agent requests':[]},following=[],done=[],mentions=[]
 const o={groups:g,following,done,mentions}
 if(state.scenario==='empty')return o
 const delivery=state.scenario==='delivery',agreed='Agreed: '+state.expiry+' (You + Theo)'
 const draft=state.briefVersion>state.published
 const task=(tid,sub)=>['tasks',tid,tid+' · '+(state.tasks.find(t=>t.id===tid)?.title||''),sub]
 const toReview=draft?briefToReview(who).length:0
 if(toReview){const n=toReview;g.Reviews.push(['brief','','Review the Brief working draft (v'+state.briefVersion+')',n+' section'+(n>1?'s':'')+' still to review · Published v'+state.published+' · Working draft (v'+state.briefVersion+')'])}
 if(who==='You'){
  if(!state.agreed&&!state.expiry)g.Decisions.push(['plan','count','Decide what the For-you badge counts','Decision U12 · You decide, then Theo confirms · Holds up OR-4'])
  if(waitingOnTheo())following.push(['plan','count','U12 · waiting on Theo','You decided “'+state.expiry+'” · Theo (Engineering) confirms'])
  if(delivery&&!state.labelReviewed)g.Reviews.push(['features','plan-review-label','Review the “Plan review” label change','Visual change · Unattributed commit 7d3f0b2'])
  g['Agent requests'].push(...proposals().map(r=>[r[0],r[1],r[2],r[3]+' · accept or keep published']))
  if(delivery)following.push(['evolution','v2.7.0','Release v2.7.0','Deployed to production '+(state.dates?.release||'')+' · reconciliation open'])
  mentions.push(['brief','count','Theo mentioned you',state.agreed?'U12 is agreed · '+agreed:'Does a task with three questions add one or three to your badge?'])
  if(state.agreed)done.push(['plan','count','U12 · For-you badge unit',agreed])
  if(state.labelReviewed)done.push(['features','plan-review-label','“Plan review” label','Reviewed'])
  if(state.published)done.push(['brief','v'+state.published,'Brief v'+state.published,'Published'+(state.dates?.briefPublished&&state.published===1?' · '+state.dates.briefPublished:'')])
 }
 if(who==='Theo'){
  if(waitingOnTheo())g.Decisions.push(['plan','count','Confirm what the For-you badge counts','Decision U12 · You proposed “'+state.expiry+'” · confirm as Engineering · Holds up OR-4'])
  else if(!state.agreed)following.push(['plan','count','U12 · waiting on You','Product decides the unit first, then you confirm'])
  g.Reviews.push(delivery?['evolution','PR-313','Review PR #313 · OR-5','Invite a missing approver · Ines · open, in review']:task('OR-5','Task contract in review · Ines'))
  if(state.agreed)g.Tasks.push(task('OR-4','Ready to start · '+agreed+(delivery?' · #311 already merged':'')))
  else following.push(task('OR-4','Blocked by U12'))
  if(!delivery)g.Tasks.push(task('OR-1','Ready to start · first task in P1'))
  following.push(...proposals().map(r=>[r[0],r[1],'Your agent · Story proposal',r[3]+' · waiting on You']))
  if(state.agreed)done.push(['plan','count','U12 · confirmed',agreed])
  if(delivery)done.push(task('OR-1','Live in production · #301'))
 }
 if(who==='Kai'){
  if(delivery){
   g.Tasks.push(task('OR-3','Partly deployed · #306 merged but missing from production v2.7.0 · get it deployed'))
   done.push(task('OR-2','Live in production · #304'))
  }else following.push(task('OR-2','Waiting on OR-1 (Theo)'),task('OR-3','Waiting on OR-2'))
 }
 if(who==='Ines'){
  following.push(delivery?['evolution','PR-313','PR #313 · OR-5 in review','Invite a missing approver · waiting on Theo']:task('OR-5','Task contract in review · waiting on Theo'))
 }
 if(who==='Lena'){
  if(delivery){
   g.Decisions.push(['evolution','candidate','Re-run or hold v2.7.1-rc.1','Staging build failed '+(state.dates?.rcFailed||'')+' · v2-team e2e timeout · you own readiness'])
   g.Tasks.push(task('OR-6','In progress · no recorded run yet'))
  }else following.push(task('OR-6',taskStatus('OR-6')||'Waiting on OR-4'))
 }
 return o
}
function groups(){return forYou().groups}
function actions(){return Object.values(groups()).flat()}
function connectAgent(){
 if(!state.connected)update({connected:true})
 toast('Agent connected')
}
function job(title){
 if(!state.connected){openAgents();return null}
 const j={title,page,id,status:'Working',brief:/\bbrief\b/i.test(title),start:state.briefVersion,made:null}
 jobs.unshift(j);chrome()
 const change=status=>{if(j.status==='Working'){j.status=status;chrome();if(dialog.open&&dialog.dataset.mode==='agents')openAgents()}}
 return {finish:()=>change('Complete'),fail:()=>change('Needs attention')}
}
// Job titles from views may name a Brief version; derive it from state (rule 2) instead of trusting the text.
function jobTitle(j){
 if(!j.brief)return j.title
 const made=j.made??(state.briefVersion>j.start?state.briefVersion:null)
 const name=j.status==='Complete'&&made?'Brief working draft (v'+made+')':'next Brief draft'
 return /\bBrief v\d+\b/i.test(j.title)?j.title.replace(/\bBrief v\d+\b/i,name):j.title
}
function chrome(){
 const count=actions().length,active=jobs.filter(j=>j.status==='Working').length
 document.body.classList.toggle('compact',collapsed)
 const navItem=p=>`<a href="${route(p)}" title="${label(p)}" aria-label="${label(p)}" ${page===p?'aria-current="page"':''}>${icon(p)}<span>${label(p)}</span></a>`
 rail.innerHTML=`<div class="ux-brand"><svg width="27" height="27" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#185845"/><path d="M7 19V9h5v10zm9-10h5v5h-5z" fill="#fff"/><circle cx="18.5" cy="18.5" r="2.5" fill="#bedd9e"/></svg><b>Agent Board</b>${btn('toggle','panel',collapsed?'Expand navigation':'Collapse navigation')}</div>
  <div class="ux-rail-items">${navItem('story')}${navItem('workshop')}<div class="ux-child">${navItem('brief')}</div>
  ${['plan','tasks','features','evolution'].map(navItem).join('')}<hr>${navItem('presentation')}</div>
  <div class="ux-bottom">${btn('search','search','Search and commands','<span>Search</span><kbd>⌘ K</kbd>')}
  ${btn('scenario','more','Change sample scenario (now: '+state.scenario+')',`<span>Prototype build r6</span>`)}</div>`
 topbar.innerHTML=`${btn('mobile','menu','Navigation')}${backButton()}
 <button class="ux-title" data-shell="path" title="Navigation history">Planning pipeline ${icon('down')}</button>
 <span class="ux-crumb">${icon('right')}${label(page)}</span>
 <div class="ux-spacer"></div>
 ${btn('inbox','inbox','For '+viewer()+' · '+roleOf(viewer())+' · '+count+' need'+(count===1?'s':'')+' action',`<span>For you</span>${count?'<b>'+count+'</b>':''}`)}
 ${btn('agents','agent','Agents',`<span>Agents</span><i class="${state.connected?'online':''}"></i>${active?'<b>'+active+'</b>':''}`)}
 ${btn('full','expand','Focus workspace')}
 ${viewer()==='You'?'':`<span class="ux-as" title="Viewing as ${esc(viewer())} · ${esc(roleOf(viewer()))}"><span>Viewing as <b class="ux-as-name">${esc(viewer())}</b><span class="ux-as-role"> · ${esc(roleOf(viewer()))}</span></span><button type="button" data-shell="viewer" data-name="You" title="Back to viewing as You" aria-label="Back to viewing as You">${icon('close')}<span>You</span></button></span>`}
 <button type="button" data-shell="team" class="ux-avatar${viewer()==='You'?'':' is-other'}" title="Project team · viewing as ${esc(viewer())}" aria-label="Project team · viewing as ${esc(viewer())}">${esc(viewer()[0])}</button>`
}
function backButton(){
 const t=trace().at(-1)
 if(t)return btn('back','back','Back to '+label(t.page)+(t.id?' · '+t.id:''))
 if(parent(page))return btn('back','back','Back to '+label(parent(page)))
 return `<button type="button" data-shell="back" title="No earlier page" aria-label="Back (no earlier page)" disabled>${icon('back')}</button>`
}
function panel(mode,title,body,wide=false){
 dialog.dataset.mode=mode
 dialog.className=wide?'ux-wide':''
 dialog.innerHTML=`<div class="ux-hd"><h2>${esc(title)}</h2>${btn('close','close','Close')}</div><div class="ux-panel-body">${body}</div>`
 if(!dialog.open){trigger=document.activeElement!==document.body?document.activeElement:trigger;dialog.showModal()}
}
function row(p,key,title,sub){
 return `<a class="ux-row" href="${route(p,key)}">${icon(p)}<div><strong>${esc(title)}</strong><small>${esc(sub)}</small></div>${icon('right')}</a>`
}
const PR_NOTES={301:'Merged · live in production',304:'Merged · live in production',305:'Merged · live in production',306:'Merged · missing from the production v2.7.0 deploy',311:'Fixture merged ahead of U12',313:'In review'}
const agreedText=()=>'Agreed: '+state.expiry+' (You + Theo)'
function records(){
 if(state.scenario==='empty')return [['brief','','Brief','No Brief yet · start from Workshop'],...state.sources.map(s=>['workshop',s.id,s.title,s.text])]
 const delivery=state.scenario==='delivery'
 return [
 ['plan','D07','Decision D07 · One rule for list and preview','needsYou returns every item; the landing preview shows its first three.'],
 ['plan','count','U12 · What the For-you badge counts',state.agreed?agreedText():waitingOnTheo()?'Proposed: '+state.expiry+' · waiting on Theo':'The counting unit still needs agreement.'],
 ...state.tasks.map(t=>['tasks',t.id,t.id+' · '+t.title,t.owner+' · '+(t.prs.map(n=>'PR #'+n).join(', ')||'No linked PR')]),
 ...(delivery?state.tasks.flatMap(t=>t.prs.map(n=>['evolution','PR-'+n,'PR #'+n+' · '+t.id,t.title+' · '+(PR_NOTES[n]||'Linked PR')])):[]),
 ...(delivery?[['evolution','PR-309','PR #309 · Hotfix','Zoom overlap fix · live in production, not in the plan'],['evolution','v2.7.0','Release v2.7.0 · Reconciliation','Planned vs deployed: #306 missing from production, unplanned hotfix #309']]:[]),
 ['features','for-you','Reach a pending action','Compare the capped preview with the complete For-you list.'],
 ['features','plan-review-label','Brief drawer label','Inspect the change from “Open brief” to “Plan review”.'],
 ['features','still-ok','Approve, change, Still OK','Re-approve a task after a change, with the diff.'],
 ...(delivery?[['evolution','v2.7.0','Release v2.7.0','Orientation: the complete For-you list, Story and Workshop']]:[]),
 ['brief','count','Brief · Open questions',state.agreed?'U12 '+agreedText():'What does the For-you badge count?'],
 ...state.sources.map(s=>['workshop',s.id,s.title,s.text])
 ]
}
function preview(p,key='',wide=false){
 const item=records().find(r=>r[0]===p&&r[1]===key)
 const title=item?.[2]||label(p)+' '+key
 panel('preview',title,`<p class="eyebrow">${label(p)}</p><p>${esc(item?.[3]||'Open this item to inspect the supporting evidence.')}</p>
 ${p==='features'?`<img style="width:100%" alt="Sample interface" src="${capture(key==='still-ok'?'ab-reapproved':'ab-epic-board')}">`:''}
 <div class="ux-between"><a href="${route(p,key)}" class="btn primary">Open in workspace</a>${btn('wide','expand','Toggle width')}</div>`,wide)
}
function inbox(){
 const f=forYou(),who=viewer()
 const lists={'Needs action':null,Mentions:f.mentions,Following:f.following,Done:f.done}
 const count=t=>t==='Needs action'?actions().length:lists[t].length
 const tabs=Object.keys(lists).map(tab=>`<button aria-pressed="${selectedTab===tab}" data-shell="tab" data-tab="${tab}">${tab}${count(tab)?' <span class="ux-tab-n">'+count(tab)+'</span>':''}</button>`).join('')
 const shown=Object.entries(f.groups).filter(([n,items])=>items.length||n!=='Tasks')
 const body=selectedTab==='Needs action'
  ?(actions().length?shown.map(([name,items])=>`<section class="ux-group"><h3>${name} <span class="ux-tab-n">${items.length}</span></h3>${items.map(r=>row(...r)).join('')||'<p class="muted ux-none">Nothing waiting</p>'}</section>`).join(''):'<p class="muted">Nothing needs '+(who==='You'?'you':esc(who))+' right now.</p>')
  :lists[selectedTab].map(r=>row(...r)).join('')||'<p class="muted">Nothing here right now.</p>'
 const people=(state.people||[]).map(p=>{const on=p.name===who,c=Object.values(forYou(p.name).groups).flat().length
  return `<button type="button" role="menuitemradio" aria-checked="${on}" data-shell="viewer" data-name="${esc(p.name)}">${avatar(p.name)}<span><b>${esc(p.name)}</b> · ${esc(p.role)}</span><small>${c||'—'}</small>${on?icon('check'):''}</button>`}).join('')
 const as=`<details class="ux-viewing${who==='You'?'':' is-other'}"><summary title="Switch whose work For you shows">${avatar(who)}<span>Viewing as: <b>${esc(who)}</b> · ${esc(roleOf(who))}</span>${icon('down')}</summary><div class="ux-people" role="menu" aria-label="View as">${people}</div></details>`
 panel('inbox','For '+who+' · '+roleOf(who),`${as}<div class="ux-tabs">${tabs}</div>${body}`)
}
const avatar=(name,cls='')=>`<span class="ux-face${cls}" aria-hidden="true">${esc(name[0])}</span>`
function team(){
 const who=viewer()
 panel('team','Project team',`<p class="eyebrow">View as</p><p class="muted">Switch whose work the app shows. For you, Mine filters and badges follow the person you pick.</p>
 ${(state.people||[]).map(p=>{const on=p.name===who,n=forYou(p.name);const c=Object.values(n.groups).flat().length
  return `<button type="button" class="ux-row ux-person" data-shell="viewer" data-name="${esc(p.name)}" aria-pressed="${on}">${avatar(p.name)}<div><strong>${esc(p.name)}${on?' · viewing now':''}</strong><small>${esc(p.role)} · ${c?c+' item'+(c>1?'s':'')+' need'+(c>1?'':'s')+' '+(p.name==='You'?'you':'them'):'nothing waiting'}</small></div>${on?icon('check'):''}</button>`}).join('')}`)
}
function openAgents(){
 panel('agents','Agents',`<p class="eyebrow">Simulated connection</p>
 <div class="ux-between"><strong>${state.connected?'Agent connected':'Agent offline · manual work available'}</strong>
 <button type="button" class="btn${state.connected?'':' primary'}" data-shell="connect">${state.connected?'Disconnect':'Connect agent'}</button></div>
 <p class="muted">This prototype simulates agent responses. You can keep working manually.</p>
 <h3>My assignments</h3>${jobs.map(j=>row(j.page,j.id,jobTitle(j),j.status+' · '+label(j.page))).join('')||'<p>Select content in a workspace to give your agent a task.</p>'}
 ${state.scenario==='empty'?'':'<h3>Team activity</h3>'+row('workshop','finding','Theo’s agent · Where the preview hides items','Workshop · Finding available')}`)
}
function search(){
 panel('search','Search and commands','<input aria-label="Search" placeholder="Find a workspace, decision, task or release…"><div class="ux-results"></div>')
 const input=dialog.querySelector('input')
 function filter(){
  const matches=[...pages.filter(p=>p!=='brief').map(p=>[p,'',label(p),'Workspace']),['brief','',label('brief'),'Workshop › Brief'],...records()].filter(r=>r.join(' ').toLowerCase().includes(input.value.toLowerCase().trim()))
  dialog.querySelector('.ux-results').innerHTML=matches.map(r=>row(...r)).join('')||'<p>No matches.</p>'
 }
 input.oninput=filter;input.onkeydown=e=>{if(e.key==='Enter')dialog.querySelector('a')?.click()}
 filter();input.focus()
}
function scenarios(){
 panel('scenario','Explore the prototype',`<p>Choose a sample starting point. Switching resets simulated edits in this tab.</p><p class="ux-reason">Prototype build r6 · scenario: ${esc(state.scenario)}</p>${[['empty','Empty board','Start the Planning pipeline Epic from an idea or your own sources.'],['planning','Planning','Brief v1 is published. Decide what the For-you badge counts.'],['delivery','Delivery','Compare v2.6.0 with v2.7.0, deployed to production 19 Dec 09:10.']].map(([s,t,d])=>`<button class="ux-row" data-shell="reset" data-mode="${s}">${icon(state.scenario===s?'check':'arrow')}<div><strong>${t}</strong><small>${d}</small></div></button>`).join('')}`)
}
function command(cmd,el){
 switch(cmd){
 case 'mobile':document.body.classList.toggle('nav-open');break
 case 'toggle':if(mobile.matches)close();else{collapsed=!collapsed;chrome()}break
 case 'close':close();break
 case 'back':back();break
 case 'exitfull':fullscreen(false);break
 case 'full':fullscreen(true);toast('Press Esc to exit focus mode');break
 case 'wide':dialog.classList.toggle('ux-wide');break
 case 'path':panel('path','Planning pipeline',trace().map(t=>row(t.page,t.id,label(t.page),t.id||'Overview')).join('')+row('story','','Product Story','Agent Board')+row('story','v2.7.0','Version Story','v2.7.0'));break
 case 'search':search();break
 case 'agents':openAgents();break
 case 'connect':{const on=!state.connected;update({connected:on});openAgents()
  dialog.querySelector('[data-shell="connect"]')?.focus()
  toast(on?'Agent connected':jobs.some(j=>j.status.startsWith('Interrupted'))?'Agent offline · running work interrupted, requests kept for Retry':'Agent offline · manual work available');break}
 case 'scenario':scenarios();break
 case 'reset':close();state=sample(el.dataset.mode);jobs=[];local={};scroll.clear();history.replaceState({trace:[],key:crypto.randomUUID()},'','#story');render();break
 case 'inbox':selectedTab='Needs action';inbox();break
 case 'tab':selectedTab=el.dataset.tab;inbox();break
 case 'team':team();break
 case 'viewer':{const name=el.dataset.name;if(name===viewer()){if(dialog.dataset.mode==='team')close();break}
  const mode=dialog.open?dialog.dataset.mode:'';update({viewer:name})
  if(mode==='inbox'){selectedTab='Needs action';inbox()}else close()
  toast(name==='You'?'Viewing as You again':'Viewing as '+name+' · '+roleOf(name)+'. For you and Mine now show '+name+'’s work.');break}
 }
}
dialog.addEventListener('close',()=>restoreFocus())
document.addEventListener('pointerdown',e=>{const t=e.target.closest?.('button,a,[role=button],[role=tab],[tabindex]');if(t&&!dialog.contains(t))trigger=t},true)
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target!==document.body&&!dialog.contains(e.target))trigger=e.target},true)
document.addEventListener('click',e=>{
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();return}
 const el=e.target.closest('[data-shell]');if(el){command(el.dataset.shell,el);return}
 const a=e.target.closest('a[href^="#"]')
 if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
  const [p,...r]=a.hash.slice(1).split('/'),k=r.join('/')
  if(pages.includes(p)){e.preventDefault();go(p,decodeURIComponent(k));return}
 }
 if(!rail.contains(e.target))document.body.classList.remove('nav-open')
})
window.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(e.altKey&&pages[Number(e.key)-1]){e.preventDefault();go(pages[Number(e.key)-1])}
 if(e.key==='Escape'&&!dialog.open&&!e.defaultPrevented){
 document.body.classList.remove('nav-open');if(page!=='presentation')fullscreen(false)
 }
})
let key
async function render(){
 const old=view.firstElementChild
 if(old)scroll.set(key,old.scrollTop)
 key=history.state?.key||location.hash
 close();controller?.abort();fullscreen(false)
 controller=new AbortController()
 const {signal}=controller
 const [p,...r]=location.hash.slice(1).split('/'),k=r.join('/')
 page=pages.includes(p)?p:'story'
 try{id=decodeURIComponent(k)}catch{id=''}
 chrome()
 document.title=label(page)+' · Agent Board · Prototype'
 const root=document.createElement('div')
 root.className='ux-'+page;view.replaceChildren(root)
 const ctx={page,id,state,local:local[page]??={},signal,go,back,preview,update,connect:connectAgent,job,toast,fullscreen,esc,capture,icon,canvas:(v,w,o)=>canvas(v,w,o,signal)}
 try{
  if(!$('style-'+page)){
    const link=document.createElement('link');link.rel='stylesheet';link.id='style-'+page;link.href='./'+page+'/style.css'
    await new Promise(done=>{link.onload=link.onerror=done;document.head.append(link)})
  }
  if(signal.aborted)return
  const module=await import('./'+page+'/index.js')
  if(signal.aborted)return
  const cleanup=module.mount(root,ctx)
  if(typeof cleanup==='function')signal.addEventListener('abort',cleanup,{once:true})
  if(scroll.has(key))root.scrollTop=scroll.get(key)
  requestAnimationFrame(()=>{if(!signal.aborted&&lost()&&!dialog.open)focusView()})
  if(root.querySelector('main'))console.warn(`[shell] ${page} renders a nested <main>; #view is the only main landmark. Use <article> or <div>.`)
 }catch(error){
  console.error(error)
  root.innerHTML='<div style="padding:36px"><h2>'+label(pages.includes(p)?p:'story')+'</h2><p>This prototype view is unavailable.</p><button class="btn">Reload view</button></div>'
  root.querySelector('button').onclick=()=>location.reload()
 }
}
window.addEventListener('popstate',render)
render()
