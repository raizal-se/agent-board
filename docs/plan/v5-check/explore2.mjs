import pw from '/Users/raizal.pregnanta/projects/agent-board/node_modules/.pnpm/@playwright+test@1.65.1/node_modules/@playwright/test/index.js'
const base='http://127.0.0.1:4763/v5/'
const b=await pw.chromium.launch(),p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage()
p.on('pageerror',e=>console.log('ERR',e.message))
const skip=/Collapse navigation|^Story$|^Workshop$|^Brief$|^Plan$|Prototype only|Back to|Planning pipeline$|For You|^Agents$|Search and|Focus workspace/
const list=async(tag)=>console.log('\n== '+tag+' ['+(await p.evaluate(()=>location.hash))+']\n'+(await p.evaluate(()=>[...document.querySelectorAll('button,a,input,select,textarea,[role=button],[role=menuitemradio],summary,label')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height}).map(e=>(e.dataset.shell?'['+e.dataset.shell+(e.dataset.mode?':'+e.dataset.mode:'')+(e.dataset.name?':'+e.dataset.name:'')+'] ':'')+(e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.textContent.trim().replace(/\s+/g,' ')).slice(0,60)))).filter(t=>!/^(Collapse navigation|Story|Workshop|Brief|Plan)$/.test(t)).join(' | '))
const steps=JSON.parse(process.argv[2])
for(const s of steps){
  const [k,v]=s.split(/:(.*)/s)
  try{
  if(k==='go')await p.goto(base+v)
  else if(k==='css')await p.locator(v).first().click()
  else if(k==='btn')await p.getByRole('button',{name:v,exact:false}).first().click()
  else if(k==='text')await p.getByText(v,{exact:false}).first().click()
  else if(k==='key')await p.keyboard.press(v)
  else if(k==='type')await p.keyboard.type(v)
  else if(k==='body'){console.log('\n-- body:\n'+(await p.evaluate(()=>document.body.innerText)).slice(0,+v||1500));continue}
  else if(k==='shot'){await p.screenshot({path:process.env.TMPDIR+'/'+v+'.png'});continue}
  }catch(e){console.log('FAIL',s,e.message.split('\n')[0]);continue}
  await p.waitForTimeout(500);await list(s)}
await b.close()
