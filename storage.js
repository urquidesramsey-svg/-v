import {emptyData,validateData} from './model.js';
const scope=new URL('.',location.href).pathname;
export const DB_NAME=`guanren:${scope}`;
let db;
export async function openStore(){
  db=await new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB) return reject(new Error('此浏览器不支持 IndexedDB。请使用 Safari 或现代浏览器。'));
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('state');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('请关闭其他观人窗口后重试。'));
  });
  db.onversionchange=()=>db.close();
  return readData();
}
export async function readData(){
  const value=await new Promise((resolve,reject)=>{ const tx=db.transaction('state','readonly');const r=tx.objectStore('state').get('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  if(!value) return emptyData();
  const clean=validateData(value); clean.revision=value.revision||0; return clean;
}
export function writeData(next,expectedRevision){
  const clean=validateData(next);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite'); const store=tx.objectStore('state'); let issue;
    const r=store.get('data');
    r.onsuccess=()=>{
      if((r.result?.revision||0)!==expectedRevision){issue=new Error('另一个窗口已修改记录。请关闭此表单并刷新后重试，避免覆盖新内容。');tx.abort();return;}
      clean.revision=expectedRevision+1;store.put(clean,'data');
    };
    tx.oncomplete=()=>resolve(clean);
    tx.onabort=()=>reject(issue||tx.error||new Error('保存未完成，请重试。'));
    tx.onerror=()=>{issue=tx.error;};
  });
}
