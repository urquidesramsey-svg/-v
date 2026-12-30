import {openStore,writeData,readData,DB_NAME,DB_VERSION} from '../storage.js';
import {emptyData,parseBackup,makeBackup} from '../model.js';import {legacy,multi} from './fixtures.mjs';
import {applyIncremental} from '../incremental-import.js';
import {incrementalExample} from '../import-format.js';
const log=[];const assert=(ok,msg)=>{if(!ok)throw new Error(msg);log.push(`通过：${msg}`);};
// This harness is excluded from deployment and refuses the production app path.
try{
 if(!location.pathname.endsWith('/tests/storage.html'))throw new Error('只允许独立测试路径');
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const rawPut=value=>new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite');t.objectStore('state').put(value,'data');t.oncomplete=resolve;t.onabort=()=>reject(t.error);});
 const rawGet=()=>new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const old=legacy();await rawPut(old);let loaded=await openStore();assert(loaded.schemaVersion===2&&loaded.events[0].id===old.samples[0].id&&loaded.revision===8,'旧 IndexedDB 原位迁移，版本及 revision 正确');
 assert(loaded.behaviors[0].evidence===old.samples[0].evidence&&loaded.people[0].notes[0]===old.people[0].notes[0]&&loaded.reviews[0].answers[3]==='修正','旧证据、笔记和复盘无损');
 const again=await readData();assert(JSON.stringify(again)===JSON.stringify(loaded),'重复读取不会重复迁移或增加修订号');
 let stale=false;try{await writeData(loaded,old.revision);}catch{stale=true;}assert(stale,'迁移后旧窗口修订号无法覆盖新数据');
 const bad=legacy();bad.samples[0].personId='missing';await rawPut(bad);let failed=false;try{await readData();}catch{failed=true;}assert(failed&&JSON.stringify(await rawGet())===JSON.stringify(bad),'迁移失败原始数据库值保持不变');
 await rawPut(loaded);const next=multi();loaded=await writeData(next,loaded.revision);const revision=loaded.revision;
 const a=structuredClone(loaded),b=structuredClone(loaded);a.people[0].name='先提交';b.people[0].name='后提交';const results=await Promise.allSettled([writeData(a,revision),writeData(b,revision)]);assert(results.filter(r=>r.status==='fulfilled').length===1&&results.filter(r=>r.status==='rejected').length===1,'并发写入仅一个成功');
 loaded=await readData();const backup=parseBackup(makeBackup(loaded)),cleared=await writeData(emptyData(),loaded.revision);loaded=await writeData(backup,cleared.revision);assert(loaded.events.length===1&&loaded.behaviors.length===2&&loaded.reviews[0].answers[3]==='修正'&&loaded.settings.theme==='dark','新版完整备份恢复所有实体与偏好');
 const invalid=structuredClone(loaded);invalid.behaviors[0].personId='missing';let rejected=false;try{await writeData(invalid,loaded.revision);}catch{rejected=true;}assert(rejected&&(await readData()).revision===loaded.revision,'无效写入不改变原数据和 revision');
 const beforeImport=structuredClone(loaded),incremental=incrementalExample();const plan=applyIncremental(loaded,incremental);loaded=await writeData(plan.next,loaded.revision);
 assert(loaded.events.length===beforeImport.events.length+2&&loaded.people.length===beforeImport.people.length+2&&loaded.aiAnalyses.length===2&&loaded.judgments.length===2,'增量导入一次事务保存全部关联实体');
 assert(['trainings','reviews','settings','tools','questions'].every(k=>JSON.stringify(loaded[k])===JSON.stringify(beforeImport[k]))&&JSON.stringify(loaded.behaviors[0])===JSON.stringify(beforeImport.behaviors[0]),'增量导入保留旧验证、训练、复盘、工具、问题和设置');
 const afterImport=JSON.stringify(await rawGet()),repeat=applyIncremental(loaded,incremental);assert(Object.values(repeat.counts).every(n=>!n)&&JSON.stringify(await rawGet())===afterImport,'重复预览无新增，不写入或增加 revision');
 incremental.data.events[0].event='与已导入记录冲突';let conflict=false;try{applyIncremental(loaded,incremental);}catch{conflict=true;}assert(conflict&&JSON.stringify(await rawGet())===afterImport,'增量冲突阻止整批，数据库逐字不变');
 const stalePlan=applyIncremental(loaded,{...incrementalExample(),data:{...incrementalExample().data,people:[],events:[],behaviors:[],aiAnalyses:[],judgments:[]}});
 const newer=structuredClone(loaded);newer.people[0].description='另一个窗口更新';loaded=await writeData(newer,loaded.revision);let staleImport=false;try{await writeData(stalePlan.next,stalePlan.next.revision);}catch{staleImport=true;}assert(staleImport&&(await readData()).people[0].description==='另一个窗口更新','预览期间另一窗口修改后，过期导入无法覆盖');
 db.close();document.getElementById('result').textContent=log.join('\n')+'\n全部通过';
}catch(error){document.getElementById('result').textContent=log.join('\n')+'\n失败：'+error.stack;}
