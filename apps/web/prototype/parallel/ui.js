const paths={
  story:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  workshop:'M3 3h8v7H3zM15 3h6v12h-6zM3 14h8v7H3zM15 19h6',
  brief:'M5 2h10l4 4v16H5zM14 2v6h5M8 12h8M8 16h6',
  plan:'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h3V6h3M12 12v6h3',
  tasks:'M9 5h12M9 12h12M9 19h12M2 4l2 2 3-4M2 11l2 2 3-4M3 19h2',
  features:'M2 4h20v16H2zM2 9h20M8 9v11M12 13h6M12 16h3',
  evolution:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l4 2',
  presentation:'M3 3h18v13H3zM12 16v5M7 21h10M10 7l5 3-5 3z',
  inbox:'M2 13l4-9h12l4 9v7H2zM2 13h6l1 3h6l1-3h6',
  agent:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2ZM19 2v5M16.5 4.5h5',
  team:'M14 21v-2a6 5 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7M17 14q5 1 5 7',
  expand:'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
  menu:'M3 6h18M3 12h18M3 18h18',panel:'M3 4h18v16H3zM9 4v16',
  close:'M6 6l12 12M18 6L6 18', plus:'M12 4v16M4 12h16',minus:'M5 12h14',check:'M4 12l5 5L20 6',
  arrow:'M3 12h17M14 5l7 7-7 7',back:'M21 12H4M10 5l-7 7 7 7',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',link:'M9 15l6-6M10 6l2-2a6 6 0 1 1 8 8l-2 2M6 10l-2 2a6 6 0 1 0 8 8l2-2',
  more:'M4 12h.5M12 12h.5M20 12h.5'
}
export const icon=name=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='more'?3:1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.more}"/></svg>`
export const esc=text=>String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export function canvas(view,world,options={},parentSignal){
 const abort=new AbortController(),signal=abort.signal
 const {width,height}=options
 let scale=1,x=0,y=0,space=false,pinch=0
 const points=new Map()
 Object.assign(view.style,{overflow:'hidden',touchAction:'none'})
 if(getComputedStyle(view).position==='static')view.style.position='relative'
 Object.assign(world.style,{position:'absolute',left:'0',top:'0',transformOrigin:'0 0',width:width+'px',height:height+'px'})
 const bar=document.createElement('div')
 bar.className='ux-zoom'
 bar.innerHTML=[['minus','Zoom out'],['','Reset zoom'],['plus','Zoom in'],['expand','Fit canvas']].map(([n,t])=>`<button title="${t}" aria-label="${t}">${n?icon(n):'100%'}</button>`).join('')
 view.append(bar)
 function paint(){world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;bar.children[1].textContent=Math.round(scale*100)+'%'}
 function focus(cx,cy){x=view.clientWidth/2-cx*scale;y=view.clientHeight/2-cy*scale;paint()}
 function fit(){scale=Math.max(.08,Math.min(1,(view.clientWidth-36)/width,(view.clientHeight-62)/height));focus(width/2,height/2+14/scale)}
 function zoomBy(f,cx=view.clientWidth/2,cy=view.clientHeight/2){
  const next=Math.max(.08,Math.min(3,scale*f))
  x=cx-(cx-x)*next/scale;y=cy-(cy-y)*next/scale;scale=next;paint()
 }
 const click=[()=>zoomBy(1/1.2),()=>zoomBy(1/scale),()=>zoomBy(1.2),fit]
 Array.from(bar.children).forEach((btn,i)=>btn.onclick=click[i])
 view.addEventListener('wheel',e=>{
   if(e.target.closest('textarea,select,[data-scroll]'))return
   e.preventDefault()
   const r=view.getBoundingClientRect()
   zoomBy(Math.exp(-e.deltaY*(e.ctrlKey?.01:.002)),e.clientX-r.left,e.clientY-r.top)
 },{signal,passive:false})
 const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 view.addEventListener('pointerdown',e=>{
  if(e.target.closest('.ux-zoom')||e.button===2)return
  if(!space && e.button!==1 && e.target.closest('button,a,input,textarea,select,[data-node],[contenteditable]'))return
  if(space)e.stopPropagation()
  view.setPointerCapture(e.pointerId)
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(points.size===2)pinch=distance()
  view.style.cursor='grabbing'
 },{signal,capture:true})
 view.addEventListener('pointermove',e=>{
  const p=points.get(e.pointerId);if(!p)return
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
  if(points.size===2){
   const [a,b]=points.values(),r=view.getBoundingClientRect(),d=distance()
   if(pinch)zoomBy(d/pinch,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top)
   pinch=d
  }else{x+=dx;y+=dy;paint()}
 },{signal})
 view.addEventListener('lostpointercapture',e=>{points.delete(e.pointerId);if(!points.size)view.style.cursor=''}, {signal})
 window.addEventListener('keydown',e=>{
  if(e.target.closest('button,input,textarea,select,[contenteditable]')||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
  if(e.key===' '){space=true;e.preventDefault()}
  if(e.key.toLowerCase()==='f')fit()
 },{signal})
 window.addEventListener('keyup',e=>{if(e.key===' ')space=false},{signal})
 function destroy(){abort.abort();bar.remove();parentSignal?.removeEventListener('abort',destroy)}
 parentSignal?.addEventListener('abort',destroy,{once:true})
 if(options.fit!==false)fit();else paint()
 return {focus,fit,zoomBy,destroy,get scale(){return scale}}
}
