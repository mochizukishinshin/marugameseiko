const $=id=>document.getElementById(id);
const isLocal=['localhost','127.0.0.1'].includes(location.hostname)&&location.port==='4187';
$('hosted').classList.toggle('hidden',isLocal);$('local').classList.toggle('hidden',!isLocal);
if(isLocal){
let csrf='';
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a};
const sections=[['theme','健康上のテーマ'],['background','背景・仕組み'],['dailyPoints','日常で意識すること'],['actions','今日からできること'],['cautions','注意点'],['summary','まとめ']];
const show=(msg)=>$('status').textContent=msg;
function card(p){
const a=el('article',undefined,'article');a.append(el('span','承認待ち','pill'),el('h3',p.title),el('p',p.description||'','muted'));
if(p.error){a.append(el('p',p.error,'warn'));return a}
const details=el('details'),sum=el('summary','本文と出典を確認する');details.append(sum,el('h4','導入'),el('p',p.introduction,'prose'));
for(const [key,title] of sections)details.append(el('h4',title),el('p',p.sections?.[key]||'未入力','prose'));
details.append(el('h4','参考資料'));const list=el('ul');
for(const s of p.sources||[]){const li=el('li'),link=el('a',s.title);link.href=s.url;link.rel='noopener noreferrer';link.target='_blank';li.append(link,el('span',' 確認日：'+(s.checkedAt||'未確認'),'muted'));list.append(li)}
details.append(list);a.append(details);
if(p.imageStatus==='ready'&&p.imageFilename){
const pic=el('img');pic.src='/api/draft-image?branch='+encodeURIComponent(p.branch)+'&file='+encodeURIComponent(p.imageFilename);
pic.alt=p.imageAlt||'記事画像';pic.loading='lazy';pic.style.cssText='display:block;width:100%;max-width:540px;height:auto;border-radius:12px;margin:16px 0;border:1px solid #dde6ed';
a.append(el('h4','記事画像プレビュー'),pic);
}
if(p.imageStatus!=='ready')a.append(el('p','画像が未設定のため承認できません。','warn'));
const label=el('label','予約する公開日（日本時間・朝8:00）','field'),date=el('input');date.type='date';date.min=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});label.append(date);a.append(label);
const btn=el('button','この内容で承認・予約する');btn.disabled=p.imageStatus!=='ready';const msg=el('span');const row=el('div',undefined,'row');row.append(btn,msg);a.append(row);
btn.onclick=async()=>{
if(!date.value){msg.textContent='公開日を選んでください';return}
if(!confirm(p.title+'\n公開日：'+date.value+' 8:00（日本時間）\n記事本文・出典・画像を確認し、承認しますか？'))return;
btn.disabled=true;msg.textContent='登録中…';
try{const r=await fetch('/api/approve',{method:'POST',headers:{'content-type':'application/json','x-csrf-token':csrf},body:JSON.stringify({slug:p.slug,branch:p.branch,sha:p.sha,scheduledAt:date.value+'T08:00:00+09:00'})});const data=await r.json();if(!r.ok||!data.ok)throw Error(data.error||'承認処理に失敗しました');show('承認し、予約済みに登録しました');await refresh()}
catch(e){msg.textContent=e.message;btn.disabled=p.imageStatus!=='ready'}
};return a
}
function simple(parent,items,key){parent.replaceChildren(...(items.length?items.map(x=>{const box=el('div');box.append(el('strong',x.title),el('p',x[key]||'','muted'));return box}):[el('p','記事はありません。','empty')]))}
async function refresh(){
$('refresh').disabled=true;show('読み込み中…');
try{const r=await fetch('/api/queue'),o=await r.json();if(!r.ok)throw Error(o.error||'取得に失敗');
$('draftCount').textContent=o.counts.drafts;$('scheduledCount').textContent=o.counts.approved;$('publishedCount').textContent=o.counts.published;
$('draftList').replaceChildren(...(o.drafts.length?o.drafts.map(card):[el('p','未承認の原稿はありません。','empty')]));
simple($('scheduledList'),o.approved,'scheduledAt');simple($('publishedList'),o.published,'publishedAt');show('一覧を更新しました')}
catch(e){show('接続エラー：'+e.message)}
finally{$('refresh').disabled=false}
}
$('refresh').onclick=refresh;
fetch('/api/session').then(r=>r.json()).then(o=>{csrf=o.csrf;refresh()}).catch(e=>show('認証に失敗しました：'+e.message));
}