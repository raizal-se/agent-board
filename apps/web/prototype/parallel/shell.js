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
function toast(message){
 $('toast').textContent=message
 clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)
}
function fullscreen(on){
 document.body.classList.toggle('ux-full',!!on)
 $('ux-exit-full')?.remove()
 if(on){const b=document.createElement('button');b.id='ux-exit-full';b.type='button';b.dataset.shell='exitfull';b.innerHTML=icon('close')+'<span>Exit focus</span>';document.body.append(b)}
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
function back(){if(trace().length)history.back();else go(page==='brief'?'workshop':'story')}
function update(patch){
 Object.assign(state,patch)
 chrome()
 window.dispatchEvent(new CustomEvent('uxchange',{detail:patch}))
}
function actions(){
 const a=[]
 if(state.scenario!=='empty' && !state.agreed)a.push(['plan','count','Decide what the For-you badge counts','Decision U12 · Holds up OR-4'])
 if(state.scenario==='delivery'&&!state.labelReviewed)a.push(['features','plan-review-label','Review the “Plan review” label change','Visual change · Unattributed commit 7d3f0b2'])
 if(state.briefVersion>state.published)a.push(['brief','count','Review Brief v'+state.briefVersion,'Review · Working draft'])
 return a
}
function job(title){
 if(!state.connected){openAgents();return null}
 const j={title,page,id,status:'Working'}
 jobs.unshift(j);chrome()
 const change=status=>{if(j.status==='Working'){j.status=status;chrome();if(dialog.open&&dialog.dataset.mode==='agents')openAgents()}}
 return {finish:()=>change('Complete'),fail:()=>change('Needs attention')}
}
function chrome(){
 const count=actions().length,active=jobs.filter(j=>j.status==='Working').length
 document.body.classList.toggle('compact',collapsed)
 const navItem=p=>`<a href="${route(p)}" title="${label(p)}" aria-label="${label(p)}" ${page===p?'aria-current="page"':''}>${icon(p)}<span>${label(p)}</span></a>`
 rail.innerHTML=`<div class="ux-brand"><svg width="27" height="27" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#185845"/><path d="M7 19V9h5v10zm9-10h5v5h-5z" fill="#fff"/><circle cx="18.5" cy="18.5" r="2.5" fill="#bedd9e"/></svg><b>Agent Board</b>${btn('toggle','panel',collapsed?'Expand navigation':'Collapse navigation')}</div>
  <div class="ux-rail-items">${navItem('story')}${navItem('workshop')}${page==='workshop'||page==='brief'?'<div class="ux-child">'+navItem('brief')+'</div>':''}
  ${['plan','tasks','features','evolution'].map(navItem).join('')}<hr>${navItem('presentation')}</div>
  <div class="ux-bottom">${btn('search','search','Search and commands','<span>Search</span><kbd>⌘ K</kbd>')}
  ${btn('scenario','more','Change sample scenario',`<span>Prototype · ${state.scenario}</span>`)}</div>`
 topbar.innerHTML=`${btn('mobile','menu','Navigation')}${trace().length?btn('back','back','Back to '+label(trace().at(-1).page)):''}
 <button class="ux-title" data-shell="path" title="Navigation history">Planning pipeline ${icon('down')}</button>
 <span class="ux-crumb">${icon('right')}${label(page)}</span>
 <div class="ux-spacer"></div>
 ${btn('inbox','inbox','For you · '+count,`<span>For you</span>${count?'<b>'+count+'</b>':''}`)}
 ${btn('agents','agent','Agents',`<span>Agents</span><i class="${state.connected?'online':''}"></i>${active?'<b>'+active+'</b>':''}`)}
 ${btn('full','expand','Focus workspace')}
 <button data-shell="team" class="ux-avatar" title="Team" aria-label="Team">Y</button>`
}
function panel(mode,title,body,wide=false){
 dialog.dataset.mode=mode
 dialog.className=wide?'ux-wide':''
 dialog.innerHTML=`<div class="ux-hd"><h2>${esc(title)}</h2>${btn('close','close','Close')}</div><div class="ux-panel-body">${body}</div>`
 if(!dialog.open)dialog.showModal()
}
function row(p,key,title,sub){
 return `<a class="ux-row" href="${route(p,key)}">${icon(p)}<div><strong>${esc(title)}</strong><small>${esc(sub)}</small></div>${icon('right')}</a>`
}
function records(){
 return [
 ['plan','D07','Decision D07 · One rule for list and preview','needsYou returns every item; the landing preview shows its first three.'],
 ['plan','count','U12 · What the For-you badge counts',state.agreed?'Agreed · '+state.expiry:'The counting unit still needs agreement.'],
 ...state.tasks.map(t=>['tasks',t.id,t.id+' · '+t.title,t.owner+' · '+(t.prs.map(n=>'PR #'+n).join(', ')||'No linked PR')]),
 ['features','for-you','Reach a pending action','Compare the capped preview with the complete For-you list.'],
 ['features','plan-review-label','Brief drawer label','Inspect the change from “Open brief” to “Plan review”.'],
 ['features','still-ok','Approve, change, Still OK','Re-approve a task after a change, with the diff.'],
 ['evolution','PR-304','PR #304','For you opens the complete grouped list · OR-2'],
 ['evolution','v2.7.0','Release v2.7.0','Orientation: the complete For-you list, Story and Workshop'],
 ['brief','count','Brief · Open questions','What does the For-you badge count?'],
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
 const tabs=['Needs action','Mentions','Following','Done']
 let items=actions()
 if(selectedTab==='Done')items=[...(state.agreed?[['plan','count','For-you badge unit','Agreed']]:[]),...(state.labelReviewed?[['features','plan-review-label','“Plan review” label','Reviewed']]:[]),...(state.published?[['brief','v1','Brief v'+state.published,'Published']]:[])]
 if(selectedTab==='Following')items=state.scenario==='delivery'?[['evolution','v2.7.0','Agent Board','Release v2.7.0']]:[]
 if(selectedTab==='Mentions')items=state.scenario==='empty'?[]:[['brief','count','Theo mentioned you','Does a task with three questions add one or three to your badge?']]
 panel('inbox','For you',`<div class="ux-tabs">${tabs.map(tab=>`<button aria-pressed="${selectedTab===tab}" data-shell="tab" data-tab="${tab}">${tab}</button>`).join('')}</div>
 ${items.map(r=>row(...r)).join('')||'<p class="muted">Nothing here right now.</p>'}`)
}
function openAgents(){
 panel('agents','Agents',`<p class="eyebrow">Simulated connection</p>
 <div class="ux-between"><strong>${state.connected?'Your agent is available':'Agent disconnected'}</strong>
 <button class="btn primary" data-shell="connect">${state.connected?'Disconnect':'Connect agent'}</button></div>
 <p class="muted">This prototype simulates agent responses. You can keep working manually.</p>
 <h3>My assignments</h3>${jobs.map(j=>row(j.page,j.id,j.title,j.status+' · '+label(j.page))).join('')||'<p>Select content in a workspace to give your agent a task.</p>'}
 ${state.scenario==='empty'?'':'<h3>Team activity</h3>'+row('workshop','finding','Theo’s agent · Where the preview hides items','Workshop · Finding available')}`)
}
function search(){
 panel('search','Search and commands','<input aria-label="Search" placeholder="Find a workspace, decision, task or release…"><div class="ux-results"></div>')
 const input=dialog.querySelector('input')
 function filter(){
  const matches=[...pages.map(p=>[p,'',label(p),'Workspace']),...records()].filter(r=>r.join(' ').toLowerCase().includes(input.value.toLowerCase().trim()))
  dialog.querySelector('.ux-results').innerHTML=matches.map(r=>row(...r)).join('')||'<p>No matches.</p>'
 }
 input.oninput=filter;input.onkeydown=e=>{if(e.key==='Enter')dialog.querySelector('a')?.click()}
 filter();input.focus()
}
function scenarios(){
 panel('scenario','Explore the prototype',`<p>Choose a sample starting point. Switching resets simulated edits in this tab.</p>${[['empty','Empty board','Start the Planning pipeline Epic from an idea or your own sources.'],['planning','Planning','Brief v1 is published. Decide what the For-you badge counts.'],['delivery','Delivery','Compare v2.6.0 with v2.7.0 in production (projected).']].map(([s,t,d])=>`<button class="ux-row" data-shell="reset" data-mode="${s}">${icon(state.scenario===s?'check':'arrow')}<div><strong>${t}</strong><small>${d}</small></div></button>`).join('')}`)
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
 case 'connect':close();state.connected=!state.connected;render();toast(state.connected?'Agent connected · simulation':'Agent disconnected');break
 case 'scenario':scenarios();break
 case 'reset':close();state=sample(el.dataset.mode);jobs=[];local={};scroll.clear();history.replaceState({trace:[],key:crypto.randomUUID()},'','#story');render();break
 case 'inbox':selectedTab='Needs action';inbox();break
 case 'tab':selectedTab=el.dataset.tab;inbox();break
 case 'team':panel('team','Project team','<p class="eyebrow">Sample collaborators</p>'+['You · Product lead','Theo · Engineering','Kai · Engineering','Ines · Product design','Lena · QA and release'].map(name=>'<p>'+name+'</p>').join(''));break
 }
}
document.addEventListener('click',e=>{
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();return}
 const el=e.target.closest('[data-shell]');if(el){command(el.dataset.shell,el);return}
 const a=e.target.closest('a[href^="#"]')
 if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
  const [p,k='']=a.hash.slice(1).split('/')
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
 const [p,k='']=location.hash.slice(1).split('/')
 page=pages.includes(p)?p:'story'
 try{id=decodeURIComponent(k)}catch{id=''}
 chrome()
 document.title=label(page)+' · Agent Board · Prototype'
 const root=document.createElement('div')
 root.className='ux-'+page;view.replaceChildren(root)
 const ctx={page,id,state,local:local[page]??={},signal,go,back,preview,update,connect:openAgents,job,toast,fullscreen,esc,capture,icon,canvas:(v,w,o)=>canvas(v,w,o,signal)}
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
 }catch(error){
  console.error(error)
  root.innerHTML='<div style="padding:36px"><h2>'+label(pages.includes(p)?p:'story')+'</h2><p>This prototype view is unavailable.</p><button class="btn">Reload view</button></div>'
  root.querySelector('button').onclick=()=>location.reload()
 }
}
window.addEventListener('popstate',render)
render()
