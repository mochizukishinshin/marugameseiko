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
const addPic=(filename,alt,caption)=>{const fig=el('figure'),pic=el('img');pic.src='/api/draft-image?branch='+encodeURIComponent(p.branch)+'&file='+encodeURIComponent(filename);pic.alt=alt||'記事の説明画像';pic.loading='lazy';pic.style.cssText='display:block;width:100%;max-width:600px;height:auto;border-radius:12px;border:1px solid #dde6ed';fig.style.cssText='margin:15px 0 26px';fig.append(pic);if(caption){const cap=el('figcaption',caption,'muted');cap.style.cssText='max-width:600px;font-size:14px;line-height:1.7;margin-top:7px';fig.append(cap)}return fig};
if(p.imageStatus==='ready'&&p.imageFilename){details.append(el('h4','表紙画像'),addPic(p.imageFilename,p.imageAlt,'記事冒頭に掲載する表紙'))}
for(const [key,title] of sections){
 details.append(el('h4',title),el('p',p.sections?.[key]||'未入力','prose'));
 for(const img of p.images||[])if(img.afterSection===key){details.append(addPic((img.src||'').split('/').pop(),img.alt,img.caption||'本文の挿絵'))}
}
details.append(el('h4','参考資料'));const list=el('ul');
for(const s of p.sources||[]){const li=el('li'),link=el('a',s.title);link.href=s.url;link.rel='noopener noreferrer';link.target='_blank';li.append(link,el('span',' 確認日：'+(s.checkedAt||'未確認'),'muted'));list.append(li)}
details.append(list);a.append(details);

const imageComplete=p.imageStatus==='ready'&&Array.isArray(p.images)&&p.images.length>=1&&p.images.length<=2;
if(!imageComplete)a.append(el('p','表紙と本文の挿絵が揃うまで承認できません（合計2〜3枚）。','warn'));
const label=el('label','予約する公開日（日本時間・朝8:00）','field'),date=el('input');date.type='date';date.min=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});label.append(date);a.append(label);
const btn=el('button','この内容で承認・予約する');btn.disabled=!imageComplete;const msg=el('span');const row=el('div',undefined,'row');row.append(btn,msg);a.append(row);
btn.onclick=async()=>{
if(!date.value){msg.textContent='公開日を選んでください';return}
if(!confirm(p.title+'\n公開日：'+date.value+' 8:00（日本時間）\n記事本文・出典・画像を確認し、承認しますか？'))return;
btn.disabled=true;msg.textContent='登録中…';
try{const r=await fetch('/api/approve',{method:'POST',headers:{'content-type':'application/json','x-csrf-token':csrf},body:JSON.stringify({slug:p.slug,branch:p.branch,sha:p.sha,scheduledAt:date.value+'T08:00:00+09:00'})});const data=await r.json();if(!r.ok||!data.ok)throw Error(data.error||'承認処理に失敗しました');show('承認し、予約済みに登録しました');await refresh()}
catch(e){msg.textContent=e.message;btn.disabled=!imageComplete}
};return a
}

const jstTomorrow=()=>{
 const d=new Date(Date.now()+86400000);
 return d.toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});
};
const plusDay=(d)=>{
 const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+1);
 return x.toISOString().slice(0,10);
};
const isPhotoReady=p=>p.imageStatus==='ready'&&
 /\.(webp|png|jpe?g|avif)$/i.test(p.imageFilename||'')&&
 Array.isArray(p.images)&&p.images.length>=1&&p.images.length<=2&&
 p.images.every(x=>/\.(webp|png|jpe?g|avif)$/i.test(x.src||''));
function renderBulk(data){
 const root=$('bulk-groups');if(!root)return;
 const groups=new Map();
 for(const p of data.drafts||[]){
  if(!p.branch||p.error)continue;
  if(!groups.has(p.branch))groups.set(p.branch,[]);
  groups.get(p.branch).push(p);
 }
 const usedDays=new Set((data.approved||[]).map(x=>(x.scheduledAt||'').slice(0,10)).filter(Boolean));
 root.replaceChildren();
 for(const [branch,posts] of groups){
  posts.sort((a,b)=>a.slug.localeCompare(b.slug,'ja'));
  const outer=el('div',undefined,'bulk-group');
  const title=el('h3','一括承認する記事（'+posts.length+'本）');outer.append(title);
  const intro=el('p','画像がそろった記事を選んでください。公開順は下の表示順です。','muted');outer.append(intro);
  const choices=[];
  for(const p of posts){
   const line=el('div',undefined,'bulk-row');
   const check=el('input');check.type='checkbox';check.checked=isPhotoReady(p);check.disabled=!isPhotoReady(p);
   const label=el('label');check.id='bulk-'+p.slug;label.htmlFor=check.id;
   label.append(el('strong',p.title));
   if(!isPhotoReady(p))label.append(el('div','写真の表紙と挿絵が未完成のため選択できません','warn'));
   else label.append(el('div','写真 '+(1+p.images.length)+'枚・確認可能','bulk-note'));
   line.append(check,label);outer.append(line);
   choices.push({p,check});
  }
  const actions=el('div',undefined,'bulk-actions');
  const dateLabel=el('label','公開開始日（日本時間）','field');
  const date=el('input');date.type='date';date.min=jstTomorrow();date.value=date.min;dateLabel.append(date);
  const btn=el('button','選択記事をまとめて承認・毎日予約する');
  const selectAll=el('button','画像完成記事をすべて選択');selectAll.type='button';
  selectAll.style.cssText='background:#e8f1f5;color:#154d6e';
  actions.append(dateLabel,selectAll,btn);outer.append(actions);
  const plan=el('ol',undefined,'bulk-schedule');outer.append(plan);
  const note=el('p',undefined,'muted');outer.append(note);
  const choose=()=>choices.filter(x=>x.check.checked&&!x.check.disabled).map(x=>x.p);
  let expectedDates=[];
  const update=()=>{
   const selected=choose();
   const occupied=new Set(usedDays),days=[];
   let d=date.value;
   if(!d||d<date.min){plan.replaceChildren();note.textContent='未来の公開開始日を選択してください。';btn.disabled=true;return}
   for(const p of selected){
    let attempts=0;while(occupied.has(d)&&attempts++<370)d=plusDay(d);
    if(attempts>=370)break;
    occupied.add(d);days.push({p,date:d});d=plusDay(d);
   }
   expectedDates=days.map(x=>x.date);
   plan.replaceChildren(...days.map(x=>el('li',x.date+'　朝8:00 ─ '+x.p.title)));
   note.textContent=selected.length+'本を1日1本で予約します。予約済みの日付があれば空いている次の日を使います。';
   btn.disabled=selected.length===0||days.length!==selected.length;
  };
  for(const x of choices)x.check.addEventListener('change',update);
  date.addEventListener('change',update);
  selectAll.addEventListener('click',()=>{for(const x of choices)if(!x.check.disabled)x.check.checked=true;update()});
  btn.addEventListener('click',async()=>{
   const selected=choose();if(!selected.length||btn.disabled)return;
   const items=[...plan.children].map(x=>x.textContent).join('\n');
   if(!confirm('次の'+selected.length+'本を一括承認し、毎朝8:00に順番に予約します。\n\n'+items+'\n\n本文・出典・画像を確認しましたか？'))return;
   btn.disabled=true;selectAll.disabled=true;note.textContent='GitHubに一括登録中です。画面を閉じずにご確認ください…';
   try{
    const r=await fetch('/api/approve-batch',{method:'POST',
      headers:{'content-type':'application/json','x-csrf-token':csrf},
      body:JSON.stringify({startDate:date.value,expectedDates,entries:selected.map(p=>({slug:p.slug,branch:p.branch,sha:p.sha}))})
    });
    const response=await r.json();if(!r.ok||!response.ok)throw Error(response.error||'一括承認に失敗しました');
    show(response.scheduled.length+'本を一括承認し、毎日朝8時の予約に登録しました。');
    await refresh();
   }catch(e){note.textContent='登録できませんでした：'+e.message;btn.disabled=false;selectAll.disabled=false}
  });
  update();root.append(outer);
 }
 if(groups.size===0)root.append(el('p','承認待ちのまとまった記事はありません。','empty'));
 $('bulk-status').textContent='選択した記事を一度の操作で承認・予約できます。公開日一覧をご確認ください。';
}

function simple(parent,items,key){parent.replaceChildren(...(items.length?items.map(x=>{const box=el('div');box.append(el('strong',x.title),el('p',x[key]||'','muted'));return box}):[el('p','記事はありません。','empty')]))}
async function refresh(){
$('refresh').disabled=true;show('読み込み中…');
try{const r=await fetch('/api/queue'),o=await r.json();if(!r.ok)throw Error(o.error||'取得に失敗');
$('draftCount').textContent=o.counts.drafts;$('scheduledCount').textContent=o.counts.approved;$('publishedCount').textContent=o.counts.published;
$('draftList').replaceChildren(...(o.drafts.length?o.drafts.map(card):[el('p','未承認の原稿はありません。','empty')]));
renderBulk(o);
simple($('scheduledList'),o.approved,'scheduledAt');simple($('publishedList'),o.published,'publishedAt');show('一覧を更新しました')}
catch(e){show('接続エラー：'+e.message)}
finally{$('refresh').disabled=false}
}
$('refresh').onclick=refresh;
fetch('/api/session').then(r=>r.json()).then(o=>{csrf=o.csrf;refresh()}).catch(e=>show('認証に失敗しました：'+e.message));
}