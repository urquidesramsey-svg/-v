import {openStore,writeData,readData} from '../storage.js';
import {emptyData,parseBackup,makeBackup,defaultTraining} from '../model.js';
const log=[];
function assert(value,message){if(!value)throw new Error(message);log.push(`通过：${message}`);}
try{
  const initial=await openStore();
  let data=await writeData(emptyData(),initial.revision);
  const at=new Date().toISOString();
  const next=structuredClone(data);
  next.people.push({id:'qa-person',name:'独立存储测试',type:'book',book:'虚构测试书',description:'仅测试',notes:Array(8).fill('可修订认识'),createdAt:at,updatedAt:at});
  next.samples.push({id:'qa-sample',personId:'qa-person',date:'2026-12-27',source:'测试',dimension:3,event:'<img src=x onerror=alert(1)> 仅作为文本保存',reaction:'原话',hypothesis:'推测',alternatives:'其他解释',evidence:'新证据',status:'revised',createdAt:at,updatedAt:at});
  next.trainings.push(defaultTraining('2026-12-21'));
  next.reviews.push({week:'2026-12-21',answers:['发现','支持','过读','修正','下周'],updatedAt:at});
  next.settings.theme='dark';
  data=await writeData(next,data.revision);
  let loaded=await readData();
  assert(loaded.people.length===1&&loaded.samples.length===1,'人物与样本在同一事务中保存');
  assert(loaded.samples[0].event===next.samples[0].event,'特殊字符原样存储');
  const revision=data.revision;
  const a=structuredClone(data),b=structuredClone(data);a.people[0].name='先提交';b.people[0].name='后提交';
  const concurrent=await Promise.allSettled([writeData(a,revision),writeData(b,revision)]);
  assert(concurrent.filter(r=>r.status==='fulfilled').length===1&&concurrent.filter(r=>r.status==='rejected').length===1,'并发写入仅一个成功，过期窗口不会覆盖');
  loaded=await readData();
  const backup=makeBackup(loaded);
  const restored=parseBackup(backup);
  data=await writeData(emptyData(),loaded.revision);
  data=await writeData(restored,data.revision);
  loaded=await readData();
  assert(loaded.people[0].name==='先提交'&&loaded.reviews[0].answers[3]==='修正'&&loaded.settings.theme==='dark'&&loaded.trainings.length===1,'完整备份恢复所有实体及偏好');
  const invalid=structuredClone(loaded);invalid.samples[0].personId='missing';
  let rejected=false;try{await writeData(invalid,loaded.revision);}catch{rejected=true;}
  assert(rejected&&(await readData()).revision===loaded.revision,'无效备份写入失败且原数据不变');
  document.getElementById('result').textContent=log.join('\n')+'\n全部通过';
}catch(error){document.getElementById('result').textContent=log.join('\n')+'\n失败：'+error.stack;}
