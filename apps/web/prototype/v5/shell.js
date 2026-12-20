import {pages,label,sample,roleGroupOf,dimensionCanAgree,planStatus} from './sample.js'
import {icon,esc,canvas} from './ui.js'
import {textDiff} from './brief/index.js'

const $=id=>document.getElementById(id)
const rail=$('rail'),topbar=$('top'),view=$('view'),dialog=$('dialog')
const mobile=matchMedia('(max-width: 760px)')
let state=sample(),local={},jobs=[],controller,page,id='',timer,runEpoch=1
state._epoch=runEpoch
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
function fullscreen(on,opts={}){
 const was=document.body.classList.contains('ux-full')
 document.body.classList.toggle('ux-full',!!on)
 $('ux-exit-full')?.remove()
 if(on&&!opts.hideExitPill){const b=document.createElement('button');b.id='ux-exit-full';b.type='button';b.dataset.shell='exitfull';b.innerHTML=icon('close')+'<span>Exit focus</span>';document.body.append(b)}
 if(was&&!on&&$('toast').textContent===FOCUS_HINT){clearTimeout(timer);$('toast').textContent=''}
}
function close(){
 if(dialog.open)dialog.close()
 document.body.classList.remove('nav-open')
}
function trace(){return (history.state?.trace||[]).filter(t=>t&&pages.includes(t.page))}
function go(p,k=''){
 if(!pages.includes(p))return
 if(p==='story')k=''
 close()
 if(location.hash!==route(p,k)){
  history.pushState({trace:[...trace(),{page,id}],key:crypto.randomUUID()},'',route(p,k))
 }
 render()
}
const parent=p=>p==='story'?'':'story'
function back(){if(trace().length)history.back();else if(parent(page))go(parent(page))}
function update(patch){
 // Losing the agent interrupts every running job (same path as Workshop's "Simulate lost connection"):
 // views hear connected:false on uxchange and keep the request for Retry; the shell stops counting the job.
 if(patch.connected===false&&state.connected)jobs.forEach(j=>{if(j.running)j.running=false})
 Object.assign(state,patch)
 if('briefVersion' in patch)jobs.forEach(j=>{if(j.brief&&j.made==null&&state.briefVersion>j.start)j.made=state.briefVersion})
 chrome()
 window.dispatchEvent(new CustomEvent('uxchange',{detail:patch}))
}
const viewer=()=>state.viewer||'You'
const roleOf=name=>(state.people||[]).find(p=>p.name===name)?.role||''
function forYou(who=viewer()){
 const role=roleGroupOf(state,who)
 const out=[]
 if(state.brief?.sections){
  for(const s of state.brief.sections){
   if(!s.generated&&s.owner===role&&(s.status==='Draft'||s.status==='Changed')){
    out.push(['brief',s.id,`§${s.n} ${s.title}`,`${s.status} · ${s.owner}`])
   }
  }
 }
 for(const it of state.items||[]){
  if(it.status==='Blocks'&&(it.addressee===role||it.addressee===who)){
   out.push(['plan',it.id,`${it.code} · ${it.title}`,`Blocks · ${it.addressee}`])
  }
 }
 if((role==='Product'||role==='Engineering')&&state.plan?.dimensions){
  const dims=state.plan.dimensions
  const overall=planStatus(state)
  const anyBlocks=(state.items||[]).some(it=>it.status==='Blocks')
  if(overall==='Changed'){
   const waiting=dims.filter(d=>d.status==='Changed'&&dimensionCanAgree(state,d).ok&&!d.signatures?.[role])
   if(waiting.length){
    out.push(['plan',waiting.length===1?waiting[0].id:'',`${waiting.length} changed dimension${waiting.length===1?'':'s'} to re-agree`,`${waiting.map(d=>d.title).join(', ')} · ${role}`])
   }
  }else if(overall==='Draft'&&!anyBlocks){
   const unagreed=dims.filter(d=>d.status!=='Agreed')
   if(unagreed.length&&unagreed.every(d=>dimensionCanAgree(state,d).ok)&&unagreed.some(d=>!d.signatures?.[role])){
    out.push(['plan','','Plan agreement waiting on you',`Draft · ${role}`])
   }
  }
 }
 if(role==='Product'&&state.story?.stale){
  out.push(['story','','Update Story',`Out of date · Based on Brief v${state.story.briefVersion}`])
 }
 return out
}
function actions(){return forYou()}
function connectAgent(){
 if(!state.connected)update({connected:true})
}
function job(title){
 if(!state.connected){openAgents();return null}
 const epoch=runEpoch
 const j={title,page,id,running:true,epoch,brief:/\bbrief\b/i.test(title),start:state.briefVersion,made:null}
 jobs.unshift(j);chrome()
 const stop=()=>{if(j.epoch!==runEpoch)return;if(j.running){j.running=false;chrome();if(dialog.open&&dialog.dataset.mode==='agents')openAgents()}}
 return {finish:stop,fail:stop}
}
function jobTitle(j){
 if(!j.brief)return j.title
 const made=j.made??(state.briefVersion>j.start?state.briefVersion:null)
 const name=!j.running&&made?'Brief v'+made:'Brief'
 return /\bBrief v\d+\b/i.test(j.title)?j.title.replace(/\bBrief v\d+\b/i,name):j.title
}
function chrome(){
 const count=actions().length,active=jobs.filter(j=>j.running).length
 document.body.classList.toggle('compact',collapsed)
 const navItem=p=>`<a href="${route(p)}" title="${label(p)}" aria-label="${label(p)}" ${page===p?'aria-current="page"':''}>${icon(p)}<span>${label(p)}</span></a>`
 rail.innerHTML=`<div class="ux-brand"><svg width="27" height="27" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#185845"/><path d="M7 19V9h5v10zm9-10h5v5h-5z" fill="#fff"/><circle cx="18.5" cy="18.5" r="2.5" fill="#bedd9e"/></svg><b>Agent Board</b>${btn('toggle','panel',collapsed?'Expand navigation':'Collapse navigation')}</div>
  <div class="ux-rail-items">${pages.map(navItem).join('')}</div>
  <div class="ux-bottom">${btn('scenario','more','Prototype only · Change sample scenario (now: '+state.scenario+')',`<span>Scenario: ${esc(state.scenario)}</span><em class="ux-proto-tag">Prototype</em>`)}</div>`
 topbar.innerHTML=`${btn('mobile','menu','Navigation')}${backButton()}
 <button class="ux-title" data-shell="path" title="Navigation history">Planning pipeline ${icon('down')}</button>
 <span class="ux-crumb">${icon('right')}${label(page)}</span>
 <div class="ux-spacer"></div>
 ${btn('inbox','inbox','For '+viewer()+' · '+roleOf(viewer())+' · '+count+' need'+(count===1?'s':'')+' action',`<span>For you</span>${count?'<b>'+count+'</b>':''}`)}
 ${btn('agents','agent','Agents',`<span>Agents</span>${active?'<b>'+active+'</b>':''}`)}
 ${btn('search','search','Search and commands (⌘K)',`<span>Search</span>`)}
 ${btn('full','expand','Focus workspace')}
 ${viewer()==='You'?'':`<span class="ux-as" title="Prototype only · Viewing as ${esc(viewer())} · ${esc(roleOf(viewer()))}"><em class="ux-proto-tag">Prototype</em><span>Viewing as <b class="ux-as-name">${esc(viewer())}</b><span class="ux-as-role"> · ${esc(roleOf(viewer()))}</span></span><button type="button" data-shell="viewer" data-name="You" title="Back to viewing as You" aria-label="Back to viewing as You">${icon('close')}<span>You</span></button></span>`}
 <button type="button" data-shell="team" class="ux-avatar${viewer()==='You'?'':' is-other'}" title="Prototype only · View as (${esc(viewer())})" aria-label="Prototype only · View as (${esc(viewer())})">${esc(viewer()[0])}</button>`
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
function records(){
 const itemRows=(state.items||[]).map(it=>['plan',it.id,`${it.code} · ${it.title}`,`${it.status}${it.answer?' · '+it.answer:it.assumption?' · '+it.assumption:''}`])
 if(!state.brief)return [['brief','','Brief','Generate a Brief in Workshop first.'],...itemRows,...state.sources.map(s=>['workshop',s.id,s.title,Array.isArray(s.text)?s.text[0]||'':s.text||''])]
 const dimRows=(state.plan?.dimensions||[]).map(d=>['plan',d.id,`Plan · ${d.title}`,`${d.status} · ${(d.cites||[]).map(c=>'§'+c.slice(1)).join(', ')}`])
 const decRows=(state.plan?.decisions||[]).map(d=>['plan',d.id,`Decision ${d.id} · ${d.title}`,d.chosen||''])
 return [
 ...dimRows,
 ...decRows,
 ...itemRows,
 ...(state.brief.sections||[]).map(s=>['brief',s.id,`Brief §${s.n} · ${s.title}`,(s.text||'').slice(0,120)]),
 ...state.sources.map(s=>['workshop',s.id,s.title,Array.isArray(s.text)?s.text[0]||'':s.text||''])
 ]
}
function preview(p,key='',wide=false){
 if(!pages.includes(p))return
 const item=records().find(r=>r[0]===p&&r[1]===key)
 const title=item?.[2]||label(p)+(key?' '+key:'')
 panel('preview',title,`<p class="eyebrow">${label(p)}</p><p>${esc(item?.[3]||'Open this item to inspect the supporting evidence.')}</p>
 <div class="ux-between"><a href="${route(p,key)}" class="btn primary">Open in workspace</a>${btn('wide','expand','Toggle width')}</div>`,wide)
}
function inbox(){
 const items=forYou(),who=viewer()
 const body=items.length?items.map(r=>row(...r)).join(''):'<p class="muted">Nothing needs '+(who==='You'?'you':esc(who))+' right now.</p>'
 const people=(state.people||[]).map(p=>{const on=p.name===who,c=forYou(p.name).length
  return `<button type="button" role="menuitemradio" aria-checked="${on}" data-shell="viewer" data-name="${esc(p.name)}">${avatar(p.name)}<span><b>${esc(p.name)}</b> · ${esc(p.role)}</span><small>${c||'—'}</small>${on?icon('check'):''}</button>`}).join('')
 const as=`<details class="ux-viewing${who==='You'?'':' is-other'}"><summary title="Prototype only · Switch whose work For you shows">${avatar(who)}<span>Viewing as: <b>${esc(who)}</b> · ${esc(roleOf(who))}</span><em class="ux-proto-tag">Prototype</em>${icon('down')}</summary><div class="ux-people" role="menu" aria-label="View as">${people}</div></details>`
 panel('inbox','For '+who+' · '+roleOf(who),`${as}${body}`)
}
const avatar=(name,cls='')=>`<span class="ux-face${cls}" aria-hidden="true">${esc(name[0])}</span>`
function team(){
 const who=viewer()
 panel('team','View as (Prototype only)',`<p class="eyebrow">Prototype only · View as</p><p class="muted">Switch whose work the app shows. For you and role actions follow the person you pick.</p>
 ${(state.people||[]).map(p=>{const on=p.name===who,c=forYou(p.name).length
  return `<button type="button" class="ux-row ux-person" data-shell="viewer" data-name="${esc(p.name)}" aria-pressed="${on}">${avatar(p.name)}<div><strong>${esc(p.name)}${on?' · viewing now':''}</strong><small>${esc(p.role)} · ${c?c+' item'+(c>1?'s':'')+' need'+(c>1?'':'s')+' '+(p.name==='You'?'you':'them'):'nothing waiting'}</small></div>${on?icon('check'):''}</button>`}).join('')}`)
}
function openAgents(){
 const validJobs=jobs.filter(j=>pages.includes(j.page))
 panel('agents','Agents',`<p class="eyebrow">Simulated agent</p>
 <div class="ux-between"><button type="button" class="btn${state.connected?'':' primary'}" data-shell="connect">${state.connected?'Disconnect':'Connect agent'}</button></div>
 <p class="muted">Agents draft and propose only. People confirm sections, answer blockers and agree the Plan.</p>
 <h3>My assignments</h3>${validJobs.map(j=>row(j.page,j.id,jobTitle(j),label(j.page))).join('')||'<p>Select content in a workspace to ask your agent to draft or propose.</p>'}
 ${state.scenario==='empty'?'':'<h3>Team activity</h3>'+row('workshop','finding','Theo’s agent · Where the preview hides items','Workshop · Finding')}`)
}
function search(){
 panel('search','Search and commands','<input aria-label="Search" placeholder="Find a workspace, decision or source…"><div class="ux-results"></div>')
 const input=dialog.querySelector('input')
 function filter(){
  const matches=[...pages.map(p=>[p,'',label(p),'Workspace']),...records()].filter(r=>pages.includes(r[0])&&r.join(' ').toLowerCase().includes(input.value.toLowerCase().trim()))
  dialog.querySelector('.ux-results').innerHTML=matches.map(r=>row(...r)).join('')||'<p>No matches.</p>'
 }
 input.oninput=filter;input.onkeydown=e=>{if(e.key==='Enter')dialog.querySelector('a')?.click()}
 filter();input.focus()
}
function openHistory(kind='brief',snapId=''){
 const kinds=[['brief','Brief'],['plan','Plan'],['story','Story'],['workshop','Workshop']]
 const curKind=kinds.some(([k])=>k===kind)?kind:'brief'
 const list=(state.history?.[curKind]||[]).slice().reverse()
 const tabs=`<div class="ux-hist-tabs" role="tablist" aria-label="History type">${kinds.map(([k,t])=>{
  const n=(state.history?.[k]||[]).length
  return `<button type="button" role="tab" aria-selected="${k===curKind}" data-shell="hist-kind" data-kind="${k}">${t}${n?` <span class="ux-hist-n">${n}</span>`:''}</button>`
 }).join('')}</div>`
 const snap=snapId?list.find(x=>x.id===snapId):null
 if(snap){
  let detail=''
  if(curKind==='brief'){
   const curBrief=state.brief
   const secs=(snap.brief?.sections||[]).filter(s=>!s.generated)
   detail=`<p class="muted">Snapshot of <b>Brief v${snap.version}</b> · saved ${esc(snap.at)} by ${esc(snap.by)} (${esc(snap.changeKind||'Change')}). Highlighted against current Brief v${curBrief?.version||snap.version}.</p>`
    +secs.map(s=>{
     const cur=(curBrief?.sections||[]).find(x=>x.id===s.id)
     const diff=cur&&cur.text!==s.text
     return `<section class="ux-hist-sec${diff?' is-changed':''}">
      <div class="ux-hist-sh"><strong>§${s.n} ${esc(s.title)}</strong>${diff?'<span class="ux-hist-tag">Changed since this snapshot</span>':''}</div>
      ${diff?`<div class="ux-hist-diff">${textDiff(s.text,cur.text,esc)}</div>`:`<p>${esc(s.text)}</p>`}
     </section>`
    }).join('')
  }else if(curKind==='plan'){
   const curBrief=state.brief
   const dims=snap.plan?.dimensions||[]
   detail=`<p class="muted">Snapshot of <b>Plan (agreed on Brief v${snap.version})</b> · saved ${esc(snap.at)} by ${esc(snap.by)}${snap.reason?' · '+esc(snap.reason):''}.</p>`
    +dims.map(d=>{
     const pr=d.signatures?.Product,en=d.signatures?.Engineering
     const sigs=[pr?`Product: ${pr.by}`:'',en?`Engineering: ${en.by}`:''].filter(Boolean).join(' · ')||'No signatures'
     const cites=(d.cites||[]).map(sid=>{
      const oldSec=snap.citedTexts?.[sid]
      const curSec=(curBrief?.sections||[]).find(x=>x.id===sid)
      if(!oldSec&&curSec?.generated)return ''
      const diff=oldSec&&curSec&&oldSec.text!==curSec.text
      return `<div class="ux-hist-cite${diff?' is-changed':''}">
       <div class="ux-hist-sh"><span>§${oldSec?.n||sid.slice(1)} ${esc(oldSec?.title||curSec?.title||sid)}</span>${diff?'<span class="ux-hist-tag">Changed since this snapshot</span>':''}</div>
       ${diff?`<div class="ux-hist-diff">${textDiff(oldSec.text,curSec.text,esc)}</div>`:`<p class="muted">${esc(oldSec?.text||'')}</p>`}
      </div>`
     }).join('')
     return `<section class="ux-hist-sec${(snap.changedDimensions||[]).includes(d.id)?' is-changed':''}">
      <div class="ux-hist-sh"><strong>${esc(d.title)}</strong><span class="muted">${esc(d.status)}${d.agreedVersion?' · Brief v'+d.agreedVersion:''}</span></div>
      <p class="muted">${esc(sigs)}</p>${cites}
     </section>`
    }).join('')
  }else if(curKind==='workshop'){
   const curSrcs=(state.sources||[]).filter(x=>!x.proposed)
   const snapSrcs=snap.sources||[]
   detail=`<p class="muted">Snapshot of <b>Workshop #${snap.version}</b> · saved ${esc(snap.at)} by ${esc(snap.by)}${snap.reason?' · '+esc(snap.reason):''}.</p>`
    +snapSrcs.map(src=>{
     const cur=curSrcs.find(x=>x.id===src.id)
     const curText=cur?(Array.isArray(cur.text)?cur.text.join(' '):String(cur.text||'')):''
     const diff=cur&&(cur.rev!==src.rev||curText!==src.text)
     return `<section class="ux-hist-sec${diff?' is-changed':''}">
      <div class="ux-hist-sh"><strong>${esc(src.title)}</strong><span class="muted">rev ${src.rev} · ${src.checked?'Checked':'Not checked'}</span>${diff?'<span class="ux-hist-tag">Changed since this snapshot</span>':''}</div>
      ${diff&&curText!==src.text?`<div class="ux-hist-diff">${textDiff(src.text,curText,esc)}</div>`:`<p class="muted">${esc(src.text||'')}</p>`}
     </section>`
    }).join('')
  }else{
   const curStory=state.story
   const beats=snap.story?.beats||snap.story?.sections||[]
   const curBeats=curStory?.beats||curStory?.sections||[]
   detail=`<p class="muted">Snapshot of <b>Story (Brief v${snap.version})</b> · saved ${esc(snap.at)} by ${esc(snap.by)}.</p>`
    +beats.map(s=>{
     const cur=curBeats.find(x=>x.id===s.id)
     const diff=cur&&cur.text!==s.text
     return `<section class="ux-hist-sec${diff?' is-changed':''}">
      <div class="ux-hist-sh"><strong>${esc(s.label||s.title||s.id)}</strong>${diff?'<span class="ux-hist-tag">Changed since this snapshot</span>':''}</div>
      ${diff?`<div class="ux-hist-diff">${textDiff(s.text,cur.text,esc)}</div>`:`<p>${esc(s.text)}</p>`}
     </section>`
    }).join('')
  }
  panel('history','History · read-only',`${tabs}<div class="ux-between"><button type="button" class="btn" data-shell="hist-kind" data-kind="${curKind}">${icon('back')} All ${esc(curKind)} snapshots</button><span class="muted">Read-only snapshot</span></div>${detail}`,true)
  return
 }
 const rows=list.length?list.map(sn=>{
  const title=curKind==='brief'?`Brief v${sn.version}`:curKind==='plan'?`Plan · Brief v${sn.version}`:curKind==='workshop'?`Workshop · Snapshot ${sn.version}`:`Story · Brief v${sn.version}`
  const sub=`${sn.at} · ${sn.by}${sn.reason?' · '+sn.reason:sn.changedSections?.length?' · changed '+sn.changedSections.join(', '):''}`
  return `<button type="button" class="ux-row" data-shell="hist-snap" data-kind="${curKind}" data-snap="${esc(sn.id)}">${icon(curKind)}<div><strong>${esc(title)}</strong><small>${esc(sub)}</small></div>${icon('right')}</button>`
 }).join(''):`<p class="muted">No ${esc(curKind)} snapshots yet. Snapshots are saved automatically when confirmed sections, agreed plans, or Workshop sources change, or when Story is updated.</p>`
 panel('history','History · read-only',`${tabs}<p class="muted">Read-only snapshots. Open any snapshot to see what changed compared with the current version.</p>${rows}`,false)
}
function scenarios(){
 panel('scenario','Scenario picker (Prototype only)',`<p>Choose a sample starting point. Switching resets simulated edits in this tab.</p><p class="ux-reason">Prototype only · current scenario: ${esc(state.scenario)}</p>${[['empty','Empty board','Start the Planning pipeline Epic from your own sources in Workshop.'],['planning','Planning','Brief v1 is confirmed; U12 is the only blocker before Plan agreement.'],['agreed','Agreed','Brief v1 and Plan are agreed by Product and Engineering.'],['changed','Changed after agreement','§4 changed after agreement, so only Context needs re-agreement.']].map(([s,t,d])=>`<button class="ux-row" data-shell="reset" data-mode="${s}">${icon(state.scenario===s?'check':'arrow')}<div><strong>${t}</strong><small>${d}</small></div></button>`).join('')}`)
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
 case 'path':panel('path','Planning pipeline',trace().map(t=>row(t.page,t.id,label(t.page),t.id||'Overview')).join('')+row('story','','Story','Agent Board'));break
 case 'search':search();break
 case 'agents':openAgents();break
 case 'connect':{const on=!state.connected;update({connected:on});openAgents()
  dialog.querySelector('[data-shell="connect"]')?.focus()
  break}
 case 'scenario':scenarios();break
 case 'hist-kind':openHistory(el.dataset.kind||'brief');break
 case 'hist-snap':openHistory(el.dataset.kind||'brief',el.dataset.snap||'');break
 case 'reset':close();runEpoch++;state=sample(el.dataset.mode);state._epoch=runEpoch;jobs=[];local={};scroll.clear();history.replaceState({trace:[],key:crypto.randomUUID()},'','#story');render();break
 case 'inbox':inbox();break
 case 'team':team();break
 case 'viewer':{const name=el.dataset.name;if(name===viewer()){if(dialog.dataset.mode==='team')close();break}
  const mode=dialog.open?dialog.dataset.mode:'';update({viewer:name})
  if(mode==='inbox')inbox();else close()
  toast(name==='You'?'Viewing as You again':'Viewing as '+name+' · '+roleOf(name)+'. For you now shows '+name+'’s work.');break}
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
 document.body.classList.remove('nav-open');fullscreen(false)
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
 const valid=pages.includes(p)
 page=valid?p:'story'
 if(!valid||page==='story'){id=''}else{try{id=decodeURIComponent(k)}catch{id=''}}
 chrome()
 document.title=label(page)+' · Agent Board · Prototype'
 const root=document.createElement('div')
 root.className='ux-'+page;view.replaceChildren(root)
 const ctx={page,id,state,local:local[page]??={},signal,go,back,preview,openHistory,update,connect:connectAgent,job,toast,fullscreen,esc,capture,icon,canvas:(v,w,o)=>canvas(v,w,o,signal)}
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
