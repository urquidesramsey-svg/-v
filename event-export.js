import {DIMENSIONS,STATUSES,BEHAVIOR_FIELDS,JUDGMENT_STATUSES,QUESTION_STATUSES,validateData} from './model.js';
import {ANALYSIS_FIELDS} from './tools.js';
const labels={reaction:'人物反应',hypothesis:'初步推测',alternatives:'竞争解释',evidence:'验证依据',...Object.fromEntries(ANALYSIS_FIELDS[3].map(x=>[x[0],x[1]]))};
export function eventPackage(data,eventId,options={}){
 validateData(data);const selected=[eventId,...(options.historyIds||[])];
 const events=data.events.filter(e=>selected.includes(e.id));const current=events.find(e=>e.id===eventId);if(!current)throw new Error('事件不存在');
 const personIds=new Set(events.flatMap(e=>e.personIds));
 const out={app:'guanren-event',software:'观人 · 行为观察手记',version:1,exportedAt:new Date().toISOString(),currentEventId:eventId,people:data.people.filter(p=>personIds.has(p.id)).map(({id,name,type})=>({id,name,type})),events:events.map(e=>({...structuredClone(e),dimensionName:DIMENSIONS[e.dimension],behaviors:structuredClone(data.behaviors.filter(b=>b.eventId===e.id))})),aiAnalyses:options.includeAI?structuredClone(data.aiAnalyses.filter(a=>selected.includes(a.eventId))):[],judgments:options.includeJudgments?structuredClone((data.judgments||[]).filter(j=>personIds.has(j.personId))):[],questions:options.includeQuestions?structuredClone((data.questions||[]).filter(q=>personIds.has(q.personId)&&q.status!=='closed')):[]};
 // Context references to unselected events remain IDs only: never pull their contents implicitly.
 if(options.anonymous){
  const names=[...new Set(data.people.map(p=>p.name))].sort((a,b)=>b.length-a.length), aliases=new Map();
  data.people.forEach((p,i)=>{if(!aliases.has(p.name))aliases.set(p.name,`人物${letters(i)}`);});
  const idMap=new Map(data.people.map((p,i)=>[p.id,`person-${i+1}`]));
  const pattern=names.length?new RegExp(names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'):null;
  const freeText=new Set(['title','name','event','source','body','content','context','notes','reason','question',...BEHAVIOR_FIELDS]);
  const replace=(value,key='')=>typeof value==='string'?(key==='personId'||key==='personIds'?idMap.get(value)||value:freeText.has(key)&&pattern?value.replace(pattern,n=>aliases.get(n)):value):Array.isArray(value)?value.map(v=>replace(v,key)):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,replace(v,k)])):value;
  const anon=replace(out);anon.people=out.people.map(p=>({id:idMap.get(p.id),name:`人物${letters(data.people.findIndex(x=>x.id===p.id))}`,type:p.type}));anon.anonymous=true;anon.privacyNote='已替换已知人物姓名；同名人物在自由文本中无法自动区分，单位、地点、关系仍可能识别人，请人工检查。';return anon;
 }
 out.anonymous=false;return out;
}
function letters(i){let s='';do{s=String.fromCharCode(65+i%26)+s;i=Math.floor(i/26)-1;}while(i>=0);return s;}
// Neutralize Markdown syntax in user text so exports cannot embed remote images or HTML.
function literal(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\\`*_{}\[\]()#+.!|~-]/g,'\\$&');}
export function eventMarkdown(pack){
 const name=id=>pack.people.find(p=>p.id===id)?.name||'未包含的人物';
 const lines=['# 观人 · 单事件记录','',`格式：${pack.app} v${pack.version}`,'','> 用户推断与 AI 分析均不是已证实的人物特征。',pack.anonymous?'> '+pack.privacyNote:''];
 for(const e of [...pack.events].sort((a,b)=>Number(b.id===pack.currentEventId)-Number(a.id===pack.currentEventId))){
  lines.push('',`## ${e.id===pack.currentEventId?'当前事件':'选定历史事件'}：${literal(e.title||e.date)}`,'',`日期：${e.date}  来源：${literal(e.source)}  维度：${e.dimensionName}`,'',`关联人物：${e.personIds.map(name).map(literal).join('、')}`,'','### 事件背景与客观事实','',literal(e.event));
  for(const pid of e.personIds){const b=e.behaviors.find(b=>b.personId===pid);lines.push('',`### ${literal(name(pid))} 的行为`,'',literal(b?.reaction||'暂未记录'),'','#### 用户自己的推断');if(b){for(const k of BEHAVIOR_FIELDS.filter(k=>k!=='reaction'))if(b[k])lines.push('',`**${labels[k]}**`,'',literal(b[k]));lines.push('',`验证状态：${b.hypothesis.trim()?STATUSES[b.status]:'仅事实记录'}`);}else lines.push('暂未分析');}
  for(const a of pack.aiAnalyses.filter(a=>a.eventId===e.id))lines.push('',`### AI 分析：${literal(a.title||a.date)}`,'',`日期：${a.date} · ${a.personIds.length?a.personIds.map(name).map(literal).join('、'):'整个事件'}`,'','以下为独立保存的 AI 讨论内容，不自动构成验证依据。','',literal(a.body));
 }
 if(pack.judgments.length)lines.push('','## 可选上下文：阶段性判断','',...pack.judgments.map(j=>`${literal(name(j.personId))}：${literal(j.content)}\n\n维度：${DIMENSIONS[j.dimension]} · 状态：${JUDGMENT_STATUSES[j.status]}\n\n适用情境：${literal(j.context)}\n\n形成：${j.formedDate} · 最近修正：${j.lastRevisedDate||'尚无'}\n\n补充说明：${literal(j.notes)}\n\n关联事件：${j.eventIds.map(literal).join('、')}；行为记录：${j.behaviorIds.map(literal).join('、')}\n\n完整修正记录：\n\n${literal(JSON.stringify(j.history,null,2))}`));
 if(pack.questions.length)lines.push('','## 可选上下文：待观察问题','',...pack.questions.map(q=>`${literal(name(q.personId))}：${literal(q.question)}\n\n维度：${DIMENSIONS[q.dimension]} · 状态：${QUESTION_STATUSES[q.status]} · 创建：${q.createdDate}\n\n产生原因：${literal(q.reason)}\n\n来源事件：${q.eventIds.map(literal).join('、')}；来源判断：${q.judgmentIds.map(literal).join('、')}\n\n后续事件：${q.followupEventIds.map(literal).join('、')}`));
 return lines.join('\n')+'\n';
}
export function exportFilename(pack,extension){const e=pack.events.find(e=>e.id===pack.currentEventId);const title=(e.title||'未命名事件').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').slice(0,80);return `观人-事件-${e.date}-${title}.${extension}`;}
