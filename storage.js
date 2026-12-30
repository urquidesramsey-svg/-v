import {emptyData,validateData,migrateData,SCHEMA_VERSION} from './model.js';
const scope=new URL('.',location.href).pathname;
export const DB_NAME=`guanren:${scope}`;
export const DB_VERSION=1; // Physical store layout is unchanged; schemaVersion evolves independently.
let db;
export async function openStore(){
 db=await new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(new Error('此浏览器不支持 IndexedDB。请使用 Safari 或现代浏览器。'));const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('请关闭其他观人窗口后重试。'));});
 db.onversionchange=()=>db.close();return readData();
}
// Migration and validation run inside one serialized transaction. Abort leaves the old value intact.
export function readData(){return new Promise((resolve,reject)=>{
 const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');let clean,issue;
 const r=store.get('data');r.onsuccess=()=>{try{if(!r.result){clean=emptyData();return;}clean=migrateData(r.result);if(r.result.schemaVersion!==SCHEMA_VERSION){clean.revision++;store.put(clean,'data');}}catch(e){issue=e;tx.abort();}};
 tx.oncomplete=()=>resolve(clean);tx.onabort=()=>reject(issue||tx.error||new Error('读取未完成，原始记录未更改。'));tx.onerror=()=>{issue=tx.error;};
 });}
export function writeData(next,expectedRevision){
 const clean=validateData(next);
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');let issue;const r=store.get('data');
 r.onsuccess=()=>{if((r.result?.revision||0)!==expectedRevision||r.result&&r.result.schemaVersion!==SCHEMA_VERSION){issue=new Error('另一个窗口已修改记录或完成升级。请关闭此表单并刷新后重试，避免覆盖新内容。');tx.abort();return;}clean.revision=expectedRevision+1;store.put(clean,'data');};
 tx.oncomplete=()=>resolve(clean);tx.onabort=()=>reject(issue||tx.error||new Error('保存未完成，请重试。'));tx.onerror=()=>{issue=tx.error;};
 });
}
