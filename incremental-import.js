import {emptyData,validateData,assert,arr,id,timestamp} from './model.js';

export const IMPORT_APP='guanren-incremental';
export const IMPORT_KINDS=['people','events','behaviors','aiAnalyses','judgments'];
export const IMPORT_LABELS={people:'人物',events:'事件',behaviors:'人物行为',aiAnalyses:'AI 分析',judgments:'人物判断'};
const fields={
 people:['id','name','type','book','description','notes','createdAt','updatedAt'],
 events:['id','title','date','source','dimension','event','personIds','createdAt','updatedAt'],
 behaviors:['id','eventId','personId','reaction','hypothesis','alternatives','evidence','status','purpose','method','tradeoffs','tendency','supplement','createdAt','updatedAt'],
 aiAnalyses:['id','eventId','title','date','personIds','body','createdAt','updatedAt'],
 judgments:['id','personId','content','dimension','eventIds','behaviorIds','context','formedDate','status','notes','lastRevisedDate','history','createdAt','updatedAt']
};
function object(value,label){assert(value&&typeof value==='object'&&!Array.isArray(value),label);return value;}
function onlyKeys(value,keys,label){object(value,label);assert(Object.keys(value).every(k=>keys.includes(k)),`${label}包含不支持的字段；请按增量格式生成，不能混入训练、复盘或设置`);}
// Key order and reference ordering do not create false conflicts. Timestamps do not identify a record.
function canonical(value,key=''){
 if(Array.isArray(value)){const values=value.map(v=>canonical(v));return ['personIds','eventIds','behaviorIds'].includes(key)?values.sort():values;}
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).filter(k=>!['createdAt','updatedAt'].includes(k)).sort().map(k=>[k,canonical(value[k],k)]));
 return value;
}
function equivalent(a,b,ignoreId=false){const left={...a},right={...b};if(ignoreId){delete left.id;delete right.id;}return JSON.stringify(canonical(left))===JSON.stringify(canonical(right));}
function differences(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!['createdAt','updatedAt'].includes(k)&&JSON.stringify(canonical(a[k],k))!==JSON.stringify(canonical(b[k],k)));}
const normalizedName=name=>name.trim().normalize('NFC');

export function parseIncremental(text){
 assert(typeof text==='string'&&text.length<=30*1024*1024,'增量文件超过 30 MB');
 let file;try{file=JSON.parse(text);}catch{throw new Error('无法读取 JSON。请使用纯 JSON 增量文件，不要包含 Markdown 代码围栏或说明文字。');}
 onlyKeys(file,['app','version','data'],'增量文件');assert(file.app===IMPORT_APP,'不是观人增量文件。完整备份请使用“从备份恢复”，单事件导出请先转换为增量格式');
 assert(file.version===1,'不支持的增量格式版本');onlyKeys(file.data,['schemaVersion',...IMPORT_KINDS],'增量数据');assert(file.data.schemaVersion===2,'增量文件须使用 schemaVersion 2');
 for(const kind of IMPORT_KINDS)for(const item of arr(file.data[kind],`${IMPORT_LABELS[kind]}列表`)){onlyKeys(item,fields[kind],IMPORT_LABELS[kind]);id(item.id);timestamp(item.createdAt);timestamp(item.updatedAt);}
 return file;
}

// Pure planner: never mutates current data, source JSON, settings or existing records.
// Choices map incoming person ID to "new" or "match:<canonical person ID>".
export function planIncremental(current,file,choices={}){
 validateData(current);
 // Re-check envelopes even when called programmatically, not just through the file picker.
 file=parseIncremental(JSON.stringify(file));
 const report={counts:Object.fromEntries(IMPORT_KINDS.map(k=>[k,0])),duplicates:[],conflicts:[],matches:[],resolutions:[],errors:[],additions:Object.fromEntries(IMPORT_KINDS.map(k=>[k,[]])),canApply:false,next:null};
 const duplicate=(kind,item,reason)=>report.duplicates.push({kind,id:item.id,reason});
 const conflict=(kind,item,reason,old)=>report.conflicts.push({kind,id:item.id,reason,fields:old?differences(old,item):[]});
 const raw={};
 for(const kind of IMPORT_KINDS){const seen=new Map();for(const item of file.data[kind]){const old=seen.get(item.id);if(old){if(equivalent(old,item))duplicate(kind,item,'文件内重复，保留第一条');else conflict(kind,item,'文件内同 ID 内容不同',old);}else seen.set(item.id,structuredClone(item));}raw[kind]=[...seen.values()];}
 // Validate every supplied person, even when an existing ID will be reused.
 let people;try{people=validateData({...emptyData(),people:raw.people}).people;}catch(error){report.errors.push(error.message);return report;}
 const next=structuredClone(current),personMap=new Map(),behaviorMap=new Map();
 for(const p of people){
  const sameId=current.people.find(x=>x.id===p.id);
  if(sameId){personMap.set(p.id,p.id);duplicate('people',p,'按 ID 使用已有档案，不覆盖');if(!equivalent(p,sameId))report.matches.push({id:p.id,targetId:p.id,name:sameId.name,reason:'ID 相同，保留已有档案内容',fields:differences(sameId,p)});continue;}
  const candidates=next.people.filter(x=>normalizedName(x.name)===normalizedName(p.name));
  const choice=Object.hasOwn(choices,p.id)?choices[p.id]:'';
  if(candidates.length){
   const target=candidates.find(x=>`match:${x.id}`===choice),resolved=choice==='new'||!!target;
   report.resolutions.push({person:p,candidates:candidates.map(x=>({id:x.id,name:x.name,type:x.type,book:x.book,description:x.description,existing:current.people.some(c=>c.id===x.id)})),choice:resolved?choice:'',resolved});
   if(target){personMap.set(p.id,target.id);duplicate('people',p,`经确认关联人物 ${target.name}（${target.id}），不覆盖档案`);report.matches.push({id:p.id,targetId:target.id,name:target.name,reason:'用户确认同一人',fields:differences(target,p)});continue;}
   // Unresolved rows remain provisional independent people; confirmation stays disabled.
  }else if(choice&&choice!=='new'){report.errors.push(`人物 ${p.id} 的匹配选择已失效，请重新选择。`);}
  personMap.set(p.id,p.id);next.people.push(p);report.additions.people.push(p);
 }
 const remap=id=>personMap.get(id)||id;
 const uniqueRefs=ids=>Array.isArray(ids)?[...new Set(ids.map(remap))]:ids;
 function add(kind,item){
  const old=next[kind].find(x=>x.id===item.id);
  if(old){if(equivalent(old,item))duplicate(kind,item,'已有相同 ID 和内容，跳过（时间戳差异不重复创建）');else conflict(kind,item,'同 ID 内容冲突；保留原记录，本批不会写入',old);return false;}
  next[kind].push(item);report.additions[kind].push(item);return true;
 }
 for(const e of raw.events)add('events',{...e,personIds:uniqueRefs(e.personIds)});
 for(const b of raw.behaviors){
  const item={...b,personId:remap(b.personId)},sameId=next.behaviors.find(x=>x.id===item.id);
  if(sameId){add('behaviors',item);behaviorMap.set(b.id,sameId.id);continue;}
  const pair=next.behaviors.find(x=>x.eventId===item.eventId&&x.personId===item.personId);
  if(pair){if(equivalent(pair,item,true)){duplicate('behaviors',item,`同一事件及人物已有相同记录，引用 ${pair.id}`);behaviorMap.set(b.id,pair.id);}else conflict('behaviors',item,'同一事件与人物已有另一份行为记录，不能覆盖或并列重复',pair);continue;}
  if(item.status!=='pending')conflict('behaviors',item,'新增人物推测必须为 pending（待验证）；请在导入后用真实证据手动验证');
  add('behaviors',item);behaviorMap.set(b.id,item.id);
 }
 for(const a of raw.aiAnalyses)add('aiAnalyses',{...a,personIds:uniqueRefs(a.personIds)});
 const snapshot=s=>{if(!s||typeof s!=='object')return s;return {...s,behaviorIds:Array.isArray(s.behaviorIds)?[...new Set(s.behaviorIds.map(id=>behaviorMap.get(id)||id))]:s.behaviorIds};};
 for(const j of raw.judgments){
  const item={...snapshot(j),personId:remap(j.personId),history:Array.isArray(j.history)?j.history.map(h=>({...h,before:snapshot(h.before),after:snapshot(h.after)})):j.history};
  if(!next.judgments.some(x=>x.id===item.id)&&(item.status!=='single'||!Array.isArray(item.history)||item.history.length||item.lastRevisedDate!==''))conflict('judgments',item,'新增人物判断仅接受 single（单次推断）、空修正历史与空最近修正日期；不自动导入验证结论');
  add('judgments',item);
 }
 for(const kind of IMPORT_KINDS)report.counts[kind]=report.additions[kind].length;
 // Validate both the proposed result and every supplied record (including ones skipped by ID).
 // The shadow is only for validation and is never persisted.
 try{
  validateData(next);
  const shadow=structuredClone(next);
  shadow.questions=[];shadow.judgments=[];
  for(const kind of ['events','aiAnalyses']){
   const incoming=raw[kind].map(x=>({...x,personIds:uniqueRefs(x.personIds)}));const ids=new Set(incoming.map(x=>x.id));shadow[kind]=[...shadow[kind].filter(x=>!ids.has(x.id)),...incoming];
  }
  // Validate supplied behaviors using canonical pair IDs, preserving uniqueness for exact repeats.
  const suppliedBehaviors=raw.behaviors.map(b=>({...b,id:behaviorMap.get(b.id)||b.id,personId:remap(b.personId)}));
  const behaviorIds=new Set(suppliedBehaviors.map(b=>b.id));const byId=new Map(suppliedBehaviors.map(b=>[b.id,b]));shadow.behaviors=[...shadow.behaviors.filter(b=>!behaviorIds.has(b.id)),...byId.values()];
  shadow.judgments=raw.judgments.map(j=>({...snapshot(j),personId:remap(j.personId),history:Array.isArray(j.history)?j.history.map(h=>({...h,before:snapshot(h.before),after:snapshot(h.after)})):j.history}));
  validateData(shadow);
 }catch(error){report.errors.push(error.message);}
 report.canApply=!report.errors.length&&!report.conflicts.length&&report.resolutions.every(r=>r.resolved);
 if(report.canApply)report.next=next;
 return report;
}

export function applyIncremental(current,file,choices={}){
 const plan=planIncremental(current,file,choices);
 if(!plan.canApply)throw new Error('增量导入尚未通过校验：请先完成人物匹配并处理全部冲突。当前数据未更改。');
 return plan;
}
