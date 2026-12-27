export const DIMENSIONS = ['父母与家庭','成长经历','心理与性格特质','为人处事','异性交往','生活状态与兴趣爱好','工作状态','缺陷与弱点'];
export const STATUSES = {pending:'待验证', supported:'已有支持', revised:'已修正', refuted:'已否定'};
export const REVIEW_FIELDS = ['本周发现了什么？','哪些判断具有充分依据？','哪些判断可能存在过度解读？','哪些判断被新的证据修正了？','下一周准备练习什么？'];
export const SCHEMA_VERSION = 1;
export const uid = () => crypto.randomUUID();
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
export function dateObject(value) { const [y,m,d] = value.split('-').map(Number); return new Date(y,m-1,d,12); }
export function addDays(value,n) { const d=dateObject(value); d.setDate(d.getDate()+n); return localDate(d); }
export function weekStart(value=localDate()) { const d=dateObject(value); return addDays(value,-((d.getDay()+6)%7)); }
export const inWeek = (value, week) => value >= week && value <= addDays(week,6);
export function defaultTraining(week=weekStart()) { return {week, dimension:3, theme:'在冲突中，观察一个人的应对', focus:'当一个人的意愿、利益或预期与现实发生冲突时，他是如何处理的？', scenes:'被拒绝、被反驳、利益冲突、犯错误、预期落空', requirements:'建议每天记录一个样本，遇不到不强求。先记下原话和动作，再考虑可能的解释。'}; }
export function emptyData() { return {schemaVersion:SCHEMA_VERSION, revision:0, people:[], samples:[], trainings:[], reviews:[], settings:{theme:'system'}}; }
export function weekStats(data,week) {
  const samples = data.samples.filter(s=>inWeek(localDate(new Date(s.createdAt)),week));
  const hypotheses = samples.filter(s=>s.hypothesis.trim());
  return {samples, total:samples.length, people:new Set(samples.map(s=>s.personId)).size, dimensions:DIMENSIONS.map((_,i)=>samples.filter(s=>s.dimension===i).length), pending:hypotheses.filter(s=>s.status==='pending').length, verified:hypotheses.filter(s=>s.status!=='pending').length};
}
export function searchSamples(data, {query='',person='',dimension='',status='',from='',to=''}={}) {
  const q=query.trim().toLocaleLowerCase(); const people=new Map(data.people.map(p=>[p.id,p]));
  return data.samples.filter(s=>(!person||s.personId===person)&&(dimension===''||s.dimension===Number(dimension))&&(!status||(status==='none'?!s.hypothesis:s.hypothesis&&s.status===status))&&(!from||s.date>=from)&&(!to||s.date<=to)&&(!q||[people.get(s.personId)?.name,people.get(s.personId)?.book,s.source,s.event,s.reaction,s.hypothesis,s.alternatives,s.evidence].join(' ').toLocaleLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
}
export function deletePerson(data,id) { data.people=data.people.filter(p=>p.id!==id); data.samples=data.samples.filter(s=>s.personId!==id); }
function assert(ok,msg) { if(!ok) throw new Error(`备份格式不正确：${msg}`); }
function obj(v,label) { assert(v&&typeof v==='object'&&!Array.isArray(v),label); return v; }
function str(v,label,max=50000) { assert(typeof v==='string'&&v.length<=max,label); return v; }
function arr(v,label,max=100000) { assert(Array.isArray(v)&&v.length<=max,label); return v; }
function date(v,label) { str(v,label,10); assert(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number(v.slice(0,4))>=1900&&localDate(dateObject(v))===v,label); return v; }
function timestamp(v) { str(v,'时间格式',32); assert(/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v)),'时间格式'); return v; }
function dimension(v) { assert(Number.isInteger(v)&&v>=0&&v<8,'分析维度'); return v; }
function id(v) { str(v,'记录标识',100); assert(/^[A-Za-z0-9_-]{1,100}$/.test(v),'记录标识'); return v; }
function week(v) { date(v,'周日期'); assert(weekStart(v)===v,'周日期必须为周一'); return v; }
function unique(values,label) { assert(new Set(values).size===values.length,`${label}重复`); }
export function validateData(input) {
  const root=obj(input,'数据对象');
  assert(root.schemaVersion===SCHEMA_VERSION,'不支持此版本，请使用兼容版本的观人');
  const clean=emptyData();
  clean.people=arr(root.people,'人物列表').map(p=>{obj(p,'人物'); assert(['real','book'].includes(p.type),'人物类型'); const notes=arr(p.notes,'人物维度',8); assert(notes.length===8,'人物应有八个维度'); return {id:id(p.id),name:str(p.name,'人物姓名',200),type:p.type,book:str(p.book,'书籍',300),description:str(p.description,'人物说明',5000),notes:notes.map(n=>str(n,'维度笔记')),createdAt:timestamp(p.createdAt),updatedAt:timestamp(p.updatedAt)};});
  unique(clean.people.map(p=>p.id),'人物标识'); const ids=new Set(clean.people.map(p=>p.id));
  assert(clean.people.every(p=>p.name.trim()),'人物姓名不能为空');
  clean.samples=arr(root.samples,'样本列表').map(s=>{
    obj(s,'样本'); assert(ids.has(s.personId),'样本关联的人物不存在'); assert(Object.hasOwn(STATUSES,s.status),'验证状态');
    const item={id:id(s.id),personId:id(s.personId),date:date(s.date,'观察日期'),source:str(s.source,'样本来源',300),dimension:dimension(s.dimension),event:str(s.event,'客观事件'),reaction:str(s.reaction,'人物反应'),hypothesis:str(s.hypothesis,'初步推测'),alternatives:str(s.alternatives,'竞争解释'),evidence:str(s.evidence,'后续验证'),status:s.status,createdAt:timestamp(s.createdAt),updatedAt:timestamp(s.updatedAt)};
    assert(item.event.trim()&&item.source.trim(),'事件和来源不能为空');
    assert(item.status==='pending'||(item.hypothesis.trim()&&item.evidence.trim()),'非待验证推测必须有推测与验证依据'); return item;
  }); unique(clean.samples.map(s=>s.id),'样本标识');
  clean.trainings=arr(root.trainings,'训练列表',10000).map(t=>{obj(t,'训练'); return {week:week(t.week),dimension:dimension(t.dimension),theme:str(t.theme,'训练主题',200),focus:str(t.focus,'核心观察点',5000),scenes:str(t.scenes,'重点场景',5000),requirements:str(t.requirements,'训练要求',5000)};}); unique(clean.trainings.map(t=>t.week),'训练周');
  clean.reviews=arr(root.reviews,'复盘列表',10000).map(r=>{obj(r,'复盘'); const answers=arr(r.answers,'复盘内容',5); assert(answers.length===5,'复盘需有五个问题');return {week:week(r.week),answers:answers.map(a=>str(a,'复盘回答')),updatedAt:timestamp(r.updatedAt)};}); unique(clean.reviews.map(r=>r.week),'复盘周');
  obj(root.settings,'设置'); assert(['system','light','dark'].includes(root.settings.theme),'主题'); clean.settings={theme:root.settings.theme};
  return clean;
}
export function parseBackup(text) {
  assert(text.length<=30*1024*1024,'文件超过 30 MB');
  let input;try{input=JSON.parse(text);}catch{throw new Error('无法读取 JSON，请选择观人导出的完整备份。');}
  assert(input.app==='guanren','不是观人备份'); return validateData(input.data);
}
export function makeBackup(data) { return JSON.stringify({app:'guanren',version:1,exportedAt:new Date().toISOString(),data},null,2); }
