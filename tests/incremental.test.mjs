import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyData,makeBackup,parseBackup,validateData} from '../model.js';
import {parseIncremental,planIncremental,applyIncremental,IMPORT_KINDS} from '../incremental-import.js';
import {incrementalExample,getImportGuide} from '../import-format.js';
import {fixture,legacy} from './fixtures.mjs';
const file=incrementalExample;
const assertBlocked=(current,incoming,choices={})=>{const before=structuredClone(current);assert.throws(()=>applyIncremental(current,incoming,choices));assert.deepEqual(current,before);};

test('完整示例批量导入五类记录，共享事件与独立分析，保留原数据所有字段',()=>{
 const current=fixture(),before=structuredClone(current),incoming=file(),original=structuredClone(incoming);
 const p=applyIncremental(current,incoming);
 assert.deepEqual(p.counts,{people:2,events:2,behaviors:3,aiAnalyses:2,judgments:2});
 for(const k of IMPORT_KINDS)assert.deepEqual(p.next[k].slice(0,current[k].length),current[k]);
 for(const k of ['trainings','reviews','settings','tools','questions','revision','schemaVersion'])assert.deepEqual(p.next[k],current[k]);
 assert.deepEqual(current,before);assert.deepEqual(incoming,original);assert.doesNotThrow(()=>validateData(p.next));
 assert.equal(p.next.events[1].personIds.length,2);assert.equal(p.next.aiAnalyses[0].body,incoming.data.aiAnalyses[0].body);
 assert.equal(p.next.behaviors[1].hypothesis,'');assert.equal(p.next.behaviors[1].evidence,'');
 assert.ok(getImportGuide().includes(JSON.stringify(incoming,null,2)));
});
test('重复导入与时间戳、字段顺序、引用顺序差异不会新增',()=>{
 const f=file(),d=applyIncremental(emptyData(),f).next;
 for(const k of IMPORT_KINDS)for(const row of f.data[k]){row.createdAt='2026-12-31T00:00:00.000Z';row.updatedAt=row.createdAt;}
 f.data.events[0].personIds.reverse();f.data.judgments[0].eventIds.reverse();
 const p=applyIncremental(d,JSON.parse(JSON.stringify(f)));assert.ok(Object.values(p.counts).every(n=>n===0));assert.deepEqual(p.next,d);assert.equal(p.duplicates.length,11);
});
test('人物 ID 优先，姓名和档案内容差异可预览但不覆盖',()=>{
 const f=file(),d=emptyData(),p=structuredClone(f.data.people[0]);p.name='本机姓名';p.notes[0]='原笔记';d.people.push(p);
 const result=applyIncremental(d,f);assert.equal(result.resolutions.length,0);assert.equal(result.counts.people,1);assert.deepEqual(result.next.people[0],p);assert.ok(result.matches[0].fields.includes('notes'));
});
test('同名不同 ID 必须确认；合并后全部人物引用重映射且可重复导入',()=>{
 const f=file(),d=emptyData();d.people=[{...structuredClone(f.data.people[0]),id:'local-a',description:'保留本机备注'}];
 const preview=planIncremental(d,f);assert.equal(preview.resolutions.length,1);assert.equal(preview.canApply,false);assertBlocked(d,f);
 const choices={'demo-person-a':'match:local-a'},r=applyIncremental(d,f,choices);assert.equal(r.counts.people,1);
 assert.deepEqual(r.next.events[0].personIds,['local-a','demo-person-b']);assert.equal(r.next.behaviors[0].personId,'local-a');assert.equal(r.next.judgments[0].personId,'local-a');
 assert.ok(Object.values(applyIncremental(r.next,f,choices).counts).every(n=>n===0));
 const independent=applyIncremental(d,f,{'demo-person-a':'new'});assert.equal(independent.counts.people,2);assert.equal(independent.next.people.length,3);
});
test('多位同名候选与文件内部同名均明确确认，事件/AI 引用去重',()=>{
 const f=file();f.data.people[1].name=f.data.people[0].name;f.data.behaviors=f.data.behaviors.filter(b=>b.personId!=='demo-person-b');f.data.judgments=[];f.data.aiAnalyses[0].personIds=['demo-person-a','demo-person-b'];
 assert.equal(planIncremental(emptyData(),f).canApply,false);
 const r=applyIncremental(emptyData(),f,{'demo-person-b':'match:demo-person-a'});assert.equal(r.counts.people,1);assert.deepEqual(r.next.events[0].personIds,['demo-person-a']);assert.deepEqual(r.next.aiAnalyses[0].personIds,['demo-person-a']);
 const d=emptyData();d.people=[{...f.data.people[0],id:'local-1'},{...f.data.people[0],id:'local-2'}];const p=planIncremental(d,f);assert.equal(p.resolutions[0].candidates.length,2);assertBlocked(d,f,{'demo-person-a':'match:missing'});
});
test('同事件同人物完全相同行为复用，判断引用同步重映射',()=>{
 const f=file(),d=applyIncremental(emptyData(),f).next;d.judgments=[];
 const oldId=f.data.behaviors[0].id;f.data.behaviors[0].id='new-behavior-id';f.data.judgments[0].behaviorIds=f.data.judgments[0].behaviorIds.map(id=>id===oldId?'new-behavior-id':id);
 const r=applyIncremental(d,f);assert.equal(r.counts.behaviors,0);assert.equal(r.next.judgments[0].behaviorIds[0],oldId);assert.equal(r.counts.judgments,2);
});
test('同 ID 内容冲突或同一人物行为冲突阻止整批，新增项也不落库',()=>{
 for(const k of ['events','behaviors','aiAnalyses','judgments']){const f=file(),d=applyIncremental(emptyData(),f).next;const prop={events:'event',behaviors:'reaction',aiAnalyses:'body',judgments:'content'}[k];f.data[k][0][prop]+='更改';f.data.people.push({...f.data.people[0],id:'brand-new',name:'新人物'});const r=planIncremental(d,f);assert.ok(r.conflicts.some(c=>c.kind===k));assertBlocked(d,f);}
 const f=file(),d=applyIncremental(emptyData(),f).next;f.data.behaviors[0].id='different-id';f.data.behaviors[0].reaction='另一段内容';assertBlocked(d,f);
});
test('文件内重复同 ID 跳过，冲突同 ID 拒绝，重复项也检查时间',()=>{
 const f=file();f.data.events.push(structuredClone(f.data.events[0]));assert.equal(applyIncremental(emptyData(),f).counts.events,2);
 f.data.events.at(-1).event='不同内容';assertBlocked(emptyData(),f);
 f.data.events.at(-1).event=f.data.events[0].event;f.data.events.at(-1).createdAt='not-a-date';assertBlocked(emptyData(),f);
});
test('可只追加引用本机人物/事件的 AI 或判断，不需重复包含档案',()=>{
 const f=file(),d=applyIncremental(emptyData(),f).next;d.aiAnalyses=[];d.judgments=[];f.data.people=[];f.data.events=[];f.data.behaviors=[];
 const r=applyIncremental(d,f);assert.deepEqual(r.counts,{people:0,events:0,behaviors:0,aiAnalyses:2,judgments:2});
});
test('失联引用、错误人物、错误日期、缺少字段和无效类型均拒绝',()=>{
 const mutations=[f=>f.data.events[0].personIds=['missing'],f=>f.data.behaviors[0].personId='missing',f=>f.data.aiAnalyses[0].eventId='missing',f=>f.data.aiAnalyses[1].personIds=['demo-person-b'],f=>f.data.judgments[0].behaviorIds=['demo-behavior-b1'],f=>f.data.events[0].date='2026-02-30',f=>delete f.data.behaviors[0].reaction,f=>f.data.people[0].notes=[],f=>f.data.events[0].dimension='3',f=>f.data.judgments[0].personId='missing'];
 for(const mutate of mutations){const f=file();mutate(f);assertBlocked(fixture(),f);}
});
test('新推测不能直接标为验证，新判断不能伪装支持或导入历史',()=>{
 for(const mutate of [f=>Object.assign(f.data.behaviors[0],{status:'supported',hypothesis:'AI 预测',evidence:'AI 回复'}),f=>f.data.judgments[0].status='supported',f=>f.data.judgments[0].lastRevisedDate='2026-12-30',f=>f.data.judgments[0].history=[{}]]){const f=file();mutate(f);assertBlocked(emptyData(),f);}
 const f=file();f.data.behaviors[0].hypothesis='自己的推测';f.data.behaviors[0].alternatives='自己的替代解释';const r=applyIncremental(emptyData(),f);assert.equal(r.next.behaviors[0].status,'pending');assert.equal(r.next.behaviors[0].hypothesis,'自己的推测');assert.equal(r.next.judgments[0].status,'single');
});
test('已存在的验证记录仍可作为重复跳过，不降级也不改写历史',()=>{
 const f=file();Object.assign(f.data.behaviors[0],{status:'supported',hypothesis:'自己验证',evidence:'后续观察'});f.data.judgments[0].status='supported';const d=validateData({...emptyData(),...f.data});
 const r=applyIncremental(d,f);assert.ok(Object.values(r.counts).every(n=>!n));assert.deepEqual(r.next,d);
});
test('完整备份、单事件、额外设置字段、非法 ID 和 Markdown 均不能混入',()=>{
 for(const text of [makeBackup(fixture()),JSON.stringify({app:'guanren-event'}),'```json\n{}\n```','null'])assert.throws(()=>parseIncremental(text));
 for(const mutate of [f=>f.data.settings={theme:'light'},f=>f.data.schemaVersion=1,f=>f.data.people[0].extra='ignored',f=>f.data.people[0].id='<script>',f=>delete f.data.aiAnalyses]){const f=file();mutate(f);assert.throws(()=>parseIncremental(JSON.stringify(f)));}
});
test('导入后完整备份可无损往返，旧版恢复不受新增规则限制',()=>{
 const r=applyIncremental(fixture(),file());assert.deepEqual(parseBackup(makeBackup(r.next)),validateData(r.next));assert.equal(parseBackup(JSON.stringify({app:'guanren',version:1,data:legacy()})).behaviors[0].status,'supported');assert.throws(()=>parseBackup(JSON.stringify(file())));
});
