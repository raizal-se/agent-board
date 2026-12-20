import pw from '/Users/raizal.pregnanta/projects/agent-board/node_modules/.pnpm/@playwright+test@1.65.1/node_modules/@playwright/test/index.js'
const base='http://127.0.0.1:4763/v5/'
const b=await pw.chromium.launch(),p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage()
p.on('pageerror',e=>console.log('ERR',e.message))
const list=async()=>console.log((await p.evaluate(()=>[...document.querySelectorAll('button,a,input,select,[role=button],summary')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height}).map(e=>(e.dataset.shell?'['+e.dataset.shell+'] ':'')+(e.getAttribute('aria-label')||e.textContent.trim().replace(/\s+/g,' ')).slice(0,70)))).join(' | '))
for(const r of process.argv.slice(2)){
  if(r.startsWith('click:')){await p.getByRole('button',{name:r.slice(6)}).first().click();await p.waitForTimeout(500);console.log('\n== after',r);await list();continue}
  if(r.startsWith('text:')){await p.getByText(r.slice(5)).first().click();await p.waitForTimeout(500);console.log('\n== after',r);await list();continue}
  await p.goto(base+'#'+r);await p.waitForTimeout(700);console.log('\n==',r);await list()}
await b.close()
