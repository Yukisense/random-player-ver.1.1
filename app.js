(() => {
'use strict';
const $=id=>document.getElementById(id);
const DB='rmp-offline-db',VERSION=1;let db,items=[],current=null,shuffle=true,repeat=false,order=[],position=0,objectUrl=null;
const audio=$('audio'),video=$('video');
function toast(s){const t=$('toast');t.textContent=s;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',2600)}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,VERSION);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('media'))d.createObjectStore('media',{keyPath:'id'});if(!d.objectStoreNames.contains('lists'))d.createObjectStore('lists',{keyPath:'name'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function tx(store,mode='readonly'){return db.transaction(store,mode).objectStore(store)}
function req(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function loadItems(){items=await req(tx('media').getAll());items.sort((a,b)=>a.added-b.added);makeOrder();render();refreshSaved()}
function makeOrder(){order=items.map(x=>x.id);if(shuffle){for(let i=order.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}if(current&&order.length>1&&order[0]===current)[order[0],order[1]]=[order[1],order[0]]}position=order.indexOf(current)}
function fmt(t){return Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00'}
function render(){ $('count').textContent=items.length+' files';$('nowmeta').textContent=items.length+'件登録済み';$('tracks').replaceChildren();if(!items.length){$('tracks').innerHTML='<div class="empty">ファイルを追加してください</div>';return}
 for(const f of items){const row=document.createElement('div');row.className='track'+(f.id===current?' active':'');const info=document.createElement('div');info.className='info';const n=document.createElement('div');n.className='name';n.textContent=f.name;const m=document.createElement('div');m.className='meta';m.textContent=(f.type||'メディア')+' · '+(f.blob.size/1048576).toFixed(1)+' MB';info.append(n,m);const p=document.createElement('button');p.textContent=f.id===current?'▶':'▷';p.onclick=()=>playId(f.id);const del=document.createElement('button');del.textContent='削除';del.onclick=()=>remove(f.id);row.append(p,info,del);$('tracks').append(row)}
}
function activePlayer(){return current&&/\.mp4$/i.test(items.find(x=>x.id===current)?.name||'')?video:audio}
function release(){audio.pause();video.pause();audio.removeAttribute('src');video.removeAttribute('src');audio.load();video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null}
async function playId(id){const f=items.find(x=>x.id===id);if(!f)return;release();current=id;position=order.indexOf(id);objectUrl=URL.createObjectURL(f.blob);const isVideo=/\.mp4$/i.test(f.name),p=isVideo?video:audio;$('art').hidden=isVideo;audio.hidden=isVideo;video.hidden=!isVideo;p.src=objectUrl;p.load();$('nowname').textContent=f.name;render();try{await p.play()}catch(e){toast('再生ボタンを押して再生してください')} }
function advance(){if(!items.length)return;if(repeat&&current){playId(current);return}if(position>=order.length-1){if(shuffle){makeOrder()}else position=0}else position++;playId(order[position])}
function back(){if(!items.length)return;if(position<=0){if(shuffle)makeOrder();else position=0}else position--;playId(order[position])}
async function addFiles(fileList){const fs=[...fileList].filter(f=>/\.(mp3|mp4|m4a)$/i.test(f.name));if(!fs.length){toast('MP3・MP4・M4Aを選んでください');return}let added=0;for(const f of fs){const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random();try{await req(tx('media','readwrite').put({id,name:f.name,type:f.type,blob:f,added:Date.now()+added}));added++}catch(e){toast('保存容量が不足している可能性があります');break}}await loadItems();toast(added+'件を端末に保存しました')}
async function remove(id){if(current===id){release();current=null;$('nowname').textContent='まだ曲が選ばれていません';$('audio').hidden=true;$('video').hidden=true;$('art').hidden=false}await req(tx('media','readwrite').delete(id));await loadItems()}
async function refreshSaved(){const lists=await req(tx('lists').getAll());const s=$('savedLists');s.replaceChildren();if(!lists.length){s.add(new Option('保存済みリストなし',''));return}for(const l of lists)s.add(new Option(l.name,l.name))}
$('files').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('play').onclick=()=>{if(!current){if(items.length){if(!order.length)makeOrder();playId(order[0])}return}const p=activePlayer();if(p.paused)p.play().catch(()=>{});else p.pause()};
$('next').onclick=advance;$('prev').onclick=back;
$('shuffle').onclick=()=>{shuffle=!shuffle;makeOrder();$('shuffle').textContent='🔀 シャッフル '+(shuffle?'ON':'OFF');$('shuffle').classList.toggle('primary',shuffle)};
$('repeat').onclick=()=>{repeat=!repeat;$('repeat').textContent='🔁 リピート '+(repeat?'ON':'OFF');$('repeat').classList.toggle('primary',repeat)};
[audio,video].forEach(p=>{p.onended=advance;p.onplay=()=>$('play').textContent='Ⅱ';p.onpause=()=>$('play').textContent='▶'});
$('clear').onclick=async()=>{if(!confirm('保存したメディアをすべて削除しますか？'))return;release();current=null;await req(tx('media','readwrite').clear());$('nowname').textContent='まだ曲が選ばれていません';$('audio').hidden=true;$('video').hidden=true;$('art').hidden=false;await loadItems();toast('すべて削除しました')};
$('saveList').onclick=async()=>{const name=$('listName').value.trim();if(!name){toast('プレイリスト名を入力してください');return}await req(tx('lists','readwrite').put({name,ids:items.map(x=>x.id)}));await refreshSaved();$('savedLists').value=name;toast('プレイリストを保存しました')};
$('loadList').onclick=async()=>{const name=$('savedLists').value;if(!name)return;const l=await req(tx('lists').get(name));if(!l)return;const wanted=new Set(l.ids);items.sort((a,b)=>l.ids.indexOf(a.id)-l.ids.indexOf(b.id));items=items.filter(x=>wanted.has(x.id));current=null;makeOrder();render();$('nowname').textContent='プレイリスト「'+name+'」';toast('プレイリストを読み込みました')};
$('deleteList').onclick=async()=>{const name=$('savedLists').value;if(!name)return;await req(tx('lists','readwrite').delete(name));await refreshSaved();toast('保存リストを削除しました')};
$('export').onclick=()=>{const data={format:'rmp-playlist-v1',lists:[]};req(tx('lists').getAll()).then(l=>{data.lists=l;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='my-playlists.json';a.click();URL.revokeObjectURL(a.href)})};
$('importList').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());for(const l of d.lists||[])if(l.name&&Array.isArray(l.ids))await req(tx('lists','readwrite').put(l));await refreshSaved();toast('リストを読み込みました')}catch(err){toast('ファイルを読み込めませんでした')}e.target.value=''};
function net(){ $('net').textContent=navigator.onLine?'オンライン':'オフライン';$('net').style.color=navigator.onLine?'#a9d8b5':'#ffcf8b'}
window.addEventListener('online',net);window.addEventListener('offline',net);net();
(async()=>{try{db=await openDB();await loadItems();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});if(navigator.storage?.persist)navigator.storage.persist().then(ok=>{if(!ok)console.info('Persistent storage not granted')});}catch(e){toast('このブラウザでは保存機能を利用できません')}})();
})();