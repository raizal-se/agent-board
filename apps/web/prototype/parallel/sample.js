export const pages=['story','workshop','brief','plan','tasks','features','evolution','presentation']
export const names=['Story','Workshop','Brief','Plan map','Task map','Feature map','Evolution','Presentation']
export const label=p=>names[pages.indexOf(p)]
export function sample(scenario='delivery'){
 const empty=scenario==='empty'
 return {scenario,connected:!empty,idea:'',sources:empty?[]:[
  {id:'prd',title:'Approval notifications · PRD',text:'Send one email to each reviewer. Open the matching request after checking access. Respect email preferences and keep web alerts.'},
  {id:'mockup',title:'Direct approval · Prototype',text:'The email links directly to the request. What happens when a link expires?'}],
  briefVersion:empty?0:scenario==='delivery'?2:1,published:empty?0:1,expiry:'',agreed:false,labelReviewed:false,baseline:'v1.7.0',release:'v1.8.0',
  tasks:[['Send one email per event','Mira',[241]],['Open a request from email','Rafi',[248]],['Respect email preferences','Sam',[245,246]],['Handle expired links','Rafi',[251]],['Track completed reviews','Mira',[253]],['Test access boundaries','Sam',[]]].map(([title,owner,prs],i)=>({id:'NC-'+(41+i),title,owner,prs}))}
}
