import {validateData as validateLegacy, DIMENSIONS, STATUSES, REVIEW_FIELDS, uid, localDate, addDays, weekStart, inWeek, defaultTraining, dateObject} from './legacy-v1.js';
import {defaultTools, ANALYSIS_FIELDS} from './tools.js';
export {DIMENSIONS,STATUSES,REVIEW_FIELDS,uid,localDate,addDays,weekStart,inWeek,defaultTraining,dateObject};
export const APP_VERSION='1.2.0';
export const SCHEMA_VERSION=2;
export const BEHAVIOR_FIELDS=['reaction','hypothesis','alternatives','evidence',...ANALYSIS_FIELDS[3].map(x=>x[0])];
export function emptyData(){return {schemaVersion:SCHEMA_VERSION,revision:0,people:[],events:[],behaviors:[],aiAnalyses:[],judgments:[],questions:[],tools:defaultTools(),trainings:[],reviews:[],settings:{theme:'system'}};}
export function emptyBehavior(){return Object.fromEntries([...BEHAVIOR_FIELDS.map(k=>[k,'']),['status','pending']]);}
export function hasBehavior(b){return BEHAVIOR_FIELDS.some(k=>b[k]?.trim());}
// Every old sample keeps its ID as both event ID and behavior ID in separate namespaces.
export function migrateData(raw){
 if(raw?.schemaVersion===SCHEMA_VERSION)return validateData(raw);
 const old=validateLegacy(raw), next=emptyData();
 Object.assign(next,{people:old.people,trainings:old.trainings,reviews:old.reviews,settings:old.settings,revision:validRevision(raw.revision)});
 for(const s of old.samples){
  const {id,date,source,dimension,event,createdAt,updatedAt}=s;
  next.events.push({id,title:'',date,source,dimension,event,personIds:[s.personId],createdAt,updatedAt});
  next.behaviors.push({...emptyBehavior(),id,eventId:id,personId:s.personId,reaction:s.reaction,hypothesis:s.hypothesis,alternatives:s.alternatives,evidence:s.evidence,status:s.status,createdAt,updatedAt});
 }
 return validateData(next);
}
export function assert(ok,message){if(!ok)throw new Error(`数据格式不正确：${message}`);}
export function str(v,label,max=50000){assert(typeof v==='string'&&v.length<=max,label);return v;}
export function arr(v,label,max=100000){assert(Array.isArray(v)&&v.length<=max,label);return v;}
export function id(v){str(v,'记录标识',100);assert(/^[A-Za-z0-9_-]{1,100}$/.test(v),'记录标识');return v;}
export function unique(v,label){assert(new Set(v).size===v.length,`${label}重复`);}
export function timestamp(v){str(v,'时间格式',32);assert(/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v)),'时间格式');return v;}
export function date(v,label='日期'){str(v,label,10);assert(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number(v.slice(0,4))>=1900&&localDate(dateObject(v))===v,label);return v;}
export function dimension(v){assert(Number.isInteger(v)&&v>=0&&v<8,'分析维度');return v;}
function validRevision(v=0){assert(Number.isSafeInteger(v)&&v>=0,'修订版本');return v;}
export function refs(v,allowed,label){const list=arr(v,label).map(id);unique(list,label);assert(list.every(x=>allowed.has(x)),`${label}关联不存在`);return list;}
export function validateData(root){
 assert(root&&typeof root==='object'&&root.schemaVersion===SCHEMA_VERSION,'不支持此版本，请使用兼容版本的观人');
 // Reuse the frozen legacy checks for unchanged profiles/training/review/theme.
 const base=validateLegacy({...root,schemaVersion:1,samples:[]}), clean=emptyData();
 Object.assign(clean,{people:base.people,trainings:base.trainings,reviews:base.reviews,settings:base.settings,revision:validRevision(root.revision)});
 const people=new Set(clean.people.map(p=>p.id));
 clean.events=arr(root.events,'事件列表').map(e=>{
  assert(e&&typeof e==='object','事件');
  const item={id:id(e.id),title:str(e.title,'事件标题',300),date:date(e.date),source:str(e.source,'事件来源',300),dimension:dimension(e.dimension),event:str(e.event,'客观事件'),personIds:refs(e.personIds,people,'事件人物'),createdAt:timestamp(e.createdAt),updatedAt:timestamp(e.updatedAt)};
  assert(item.event.trim()&&item.source.trim(),'事件和来源不能为空');return item;
 });unique(clean.events.map(e=>e.id),'事件标识');
 const events=new Map(clean.events.map(e=>[e.id,e]));
 clean.behaviors=arr(root.behaviors,'人物行为列表').map(b=>{
  assert(b&&events.get(b.eventId)?.personIds.includes(b.personId),'行为关联的人物或事件不存在');
  const item={id:id(b.id),eventId:id(b.eventId),personId:id(b.personId),...Object.fromEntries(BEHAVIOR_FIELDS.map(k=>[k,str(b[k],k)])),status:b.status,createdAt:timestamp(b.createdAt),updatedAt:timestamp(b.updatedAt)};
  assert(Object.hasOwn(STATUSES,b.status),'验证状态');assert(b.status==='pending'||(b.hypothesis.trim()&&b.evidence.trim()),'非待验证推测必须有推测与验证依据');return item;
 });unique(clean.behaviors.map(b=>b.id),'行为标识');unique(clean.behaviors.map(b=>`${b.eventId}/${b.personId}`),'事件人物行为');
 clean.aiAnalyses=arr(root.aiAnalyses,'AI 分析').map(a=>{
  assert(a&&events.has(a.eventId),'AI 分析事件不存在');
  const item={id:id(a.id),eventId:id(a.eventId),title:str(a.title,'AI 标题',300),date:date(a.date),personIds:refs(a.personIds,new Set(events.get(a.eventId).personIds),'AI 分析人物'),body:str(a.body,'AI 正文',500000),createdAt:timestamp(a.createdAt),updatedAt:timestamp(a.updatedAt)};assert(item.body.trim(),'AI 正文不能为空');return item;
 });unique(clean.aiAnalyses.map(a=>a.id),'AI 分析标识');
 clean.tools=arr(root.tools,'分析工具',1000).map(t=>{assert(t&&typeof t==='object','分析工具');const item={id:id(t.id),title:str(t.title,'工具标题',200),question:str(t.question,'工具问题',5000),example:str(t.example,'工具示例',5000)};assert(item.title.trim()&&item.question.trim(),'工具标题和问题不能为空');return item;});unique(clean.tools.map(t=>t.id),'工具标识');
 clean.reviews=clean.reviews.map((r,i)=>({...r,toolUsage:arr(root.reviews[i].toolUsage||[],'使用的工具',1000).map(t=>({toolId:id(t.toolId),title:str(t.title,'工具名称快照',200)}))}));
 clean.reviews.forEach(r=>unique(r.toolUsage.map(t=>t.toolId),'复盘工具'));
 validateKnowledge(root,clean);
 return clean;
}
export function weekStats(data,week){
 const events=data.events.filter(e=>inWeek(localDate(new Date(e.createdAt)),week));
 const behaviors=data.behaviors.filter(b=>inWeek(localDate(new Date(b.createdAt)),week));const hypotheses=behaviors.filter(b=>b.hypothesis.trim());
 const newJudgments=data.judgments.filter(j=>inWeek(localDate(new Date(j.createdAt)),week)),changedJudgments=data.judgments.filter(j=>j.history.some(h=>inWeek(localDate(new Date(h.createdAt)),week)));
 return {newJudgments,changedJudgments,toolUsage:data.reviews.find(r=>r.week===week)?.toolUsage||[],total:events.length,events,behaviors:behaviors.length,people:new Set([...events.flatMap(e=>e.personIds),...behaviors.map(b=>b.personId)]).size,dimensions:DIMENSIONS.map((_,i)=>events.filter(e=>e.dimension===i).length),pending:hypotheses.filter(b=>b.status==='pending').length,verified:hypotheses.filter(b=>b.status!=='pending').length};
}
export function searchSamples(data,{query='',person='',dimension='',status='',from='',to=''}={}){
 const q=query.trim().toLocaleLowerCase();
 return data.events.filter(e=>{
  const bs=data.behaviors.filter(b=>b.eventId===e.id&&(!person||b.personId===person));
  return (!person||e.personIds.includes(person))&&(dimension===''||e.dimension===Number(dimension))&&(!from||e.date>=from)&&(!to||e.date<=to)&&(!status||(status==='none'?!bs.some(b=>b.hypothesis.trim()):bs.some(b=>b.hypothesis.trim()&&b.status===status)))&&(!q||[e.title,e.event,e.source,...data.people.filter(p=>e.personIds.includes(p.id)).flatMap(p=>[p.name,p.book]),...bs.flatMap(b=>BEHAVIOR_FIELDS.map(k=>b[k])),...data.aiAnalyses.filter(a=>a.eventId===e.id).flatMap(a=>[a.title,a.body])].join(' ').toLocaleLowerCase().includes(q));
 }).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
}
export function unlinkPerson(data,eventId,personId){
 const e=data.events.find(e=>e.id===eventId);if(!e)return;
 removeEventReferences(data,eventId,data.behaviors.filter(b=>b.eventId===eventId&&b.personId===personId).map(b=>b.id),personId);
 e.personIds=e.personIds.filter(x=>x!==personId);data.behaviors=data.behaviors.filter(b=>!(b.eventId===eventId&&b.personId===personId));
 data.aiAnalyses.filter(a=>a.eventId===eventId).forEach(a=>a.personIds=a.personIds.filter(x=>x!==personId));
}
export function deletePerson(data,id){data.events.forEach(e=>unlinkPerson(data,e.id,id));data.people=data.people.filter(p=>p.id!==id);data.judgments=data.judgments.filter(j=>j.personId!==id);data.questions=data.questions.filter(q=>q.personId!==id);}
export function deleteEvent(data,id){removeEventReferences(data,id,data.behaviors.filter(b=>b.eventId===id).map(b=>b.id));data.events=data.events.filter(e=>e.id!==id);data.behaviors=data.behaviors.filter(b=>b.eventId!==id);data.aiAnalyses=data.aiAnalyses.filter(a=>a.eventId!==id);}
export function parseBackup(text){assert(text.length<=30*1024*1024,'文件超过 30 MB');let input;try{input=JSON.parse(text);}catch{throw new Error('无法读取 JSON，请选择观人导出的完整备份。');}assert(input?.app==='guanren','不是观人完整备份，单事件文件不能恢复数据库');assert([1,2].includes(input.version),'不支持的备份格式版本');return migrateData(input.data);}
export function makeBackup(data){return JSON.stringify({app:'guanren',version:2,exportedAt:new Date().toISOString(),data:validateData(data)},null,2);}

export const JUDGMENT_STATUSES={single:'单次推断',emerging:'初步形成',supported:'多样本支持',revised:'已修正',overturned:'已推翻'};
export const QUESTION_STATUSES={pending:'待观察',obtained:'已获得新样本',closed:'已结束'};
const SNAPSHOT_KEYS=['content','dimension','eventIds','behaviorIds','context','formedDate','status','notes'];
export function judgmentSnapshot(j){return Object.fromEntries(SNAPSHOT_KEYS.map(k=>[k,structuredClone(j[k])]));}
export function reviseJudgment(data,id,changes,{reason,eventIds=[],date:revisedDate=localDate(),at=new Date().toISOString()}){
 const j=data.judgments.find(j=>j.id===id);assert(j,'判断不存在');assert(typeof reason==='string'&&reason.trim(),'请填写修正原因');
 const before=judgmentSnapshot(j),after=judgmentSnapshot({...j,...changes});
 j.history.push({id:uid(),before,after,reason:reason.trim(),eventIds:[...eventIds],date:revisedDate,createdAt:at});
 Object.assign(j,after,{lastRevisedDate:revisedDate,updatedAt:at});return j;
}
function validateKnowledge(root,clean){
 const people=new Set(clean.people.map(p=>p.id));
 const personEvents=pid=>new Set(clean.events.filter(e=>e.personIds.includes(pid)).map(e=>e.id));
 const personBehaviors=pid=>new Set(clean.behaviors.filter(b=>b.personId===pid).map(b=>b.id));
 const snapshot=(s,pid)=>{assert(s&&typeof s==='object','判断快照');assert(Object.hasOwn(JUDGMENT_STATUSES,s.status),'判断状态');const value={content:str(s.content,'判断内容'),dimension:dimension(s.dimension),eventIds:refs(s.eventIds,personEvents(pid),'判断事件'),behaviorIds:refs(s.behaviorIds,personBehaviors(pid),'判断行为'),context:str(s.context,'适用情境'),formedDate:date(s.formedDate),status:s.status,notes:str(s.notes,'判断说明')};assert(value.content.trim(),'判断内容不能为空');return value;};
 clean.judgments=arr(root.judgments,'阶段性判断').map(j=>{
  assert(j&&people.has(j.personId),'判断人物不存在');
  const item={id:id(j.id),personId:id(j.personId),...snapshot(j,j.personId),lastRevisedDate:j.lastRevisedDate?date(j.lastRevisedDate):'',createdAt:timestamp(j.createdAt),updatedAt:timestamp(j.updatedAt),history:arr(j.history,'判断修正历史').map(h=>{assert(h&&typeof h==='object','判断历史');const item={id:id(h.id),before:snapshot(h.before,j.personId),after:snapshot(h.after,j.personId),reason:str(h.reason,'修正原因'),eventIds:refs(h.eventIds,personEvents(j.personId),'新证据事件'),date:date(h.date),createdAt:timestamp(h.createdAt)};assert(item.reason.trim(),'修正原因不能为空');return item;})};
  unique(item.history.map(h=>h.id),'修正标识');for(let i=1;i<item.history.length;i++)assert(JSON.stringify(item.history[i-1].after)===JSON.stringify(item.history[i].before),'判断修正链不连续');
  if(item.history.length){const last=item.history.at(-1);assert(JSON.stringify(last.after)===JSON.stringify(judgmentSnapshot(item))&&last.date===item.lastRevisedDate,'判断当前内容与修正历史不一致');}else assert(item.lastRevisedDate==='','没有历史的判断不能有修正日期');
  return item;
 });unique(clean.judgments.map(j=>j.id),'判断标识');
 clean.questions=arr(root.questions,'待观察问题').map(q=>{
  assert(q&&people.has(q.personId),'观察问题人物不存在');assert(Object.hasOwn(QUESTION_STATUSES,q.status),'观察问题状态');
  const item={id:id(q.id),personId:id(q.personId),question:str(q.question,'观察问题'),dimension:dimension(q.dimension),reason:str(q.reason,'产生原因'),eventIds:refs(q.eventIds,personEvents(q.personId),'问题来源事件'),judgmentIds:refs(q.judgmentIds,new Set(clean.judgments.filter(j=>j.personId===q.personId).map(j=>j.id)),'问题来源判断'),followupEventIds:refs(q.followupEventIds,personEvents(q.personId),'后续事件'),createdDate:date(q.createdDate),status:q.status,createdAt:timestamp(q.createdAt),updatedAt:timestamp(q.updatedAt)};assert(item.question.trim(),'观察问题不能为空');return item;
 });unique(clean.questions.map(q=>q.id),'观察问题标识');
}
function removeEventReferences(data,eventId,behaviorIds,personId=''){
 const remove=v=>v.filter(id=>!behaviorIds.includes(id)),strip=s=>{s.eventIds=s.eventIds.filter(id=>id!==eventId);s.behaviorIds=remove(s.behaviorIds);};
 data.judgments.filter(j=>!personId||j.personId===personId).forEach(j=>{strip(j);j.history.forEach(h=>{strip(h.before);strip(h.after);h.eventIds=h.eventIds.filter(id=>id!==eventId);});});
 data.questions.filter(q=>!personId||q.personId===personId).forEach(q=>{q.eventIds=q.eventIds.filter(id=>id!==eventId);q.followupEventIds=q.followupEventIds.filter(id=>id!==eventId);});
}
export function deleteJudgment(data,id){data.judgments=data.judgments.filter(j=>j.id!==id);data.questions.forEach(q=>q.judgmentIds=q.judgmentIds.filter(x=>x!==id));}
