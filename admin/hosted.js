// Browser-only preview of publicly visible draft PRs.
// Review and scheduling remain authenticated on the administrator's Mac.
(() => {
  if (['localhost','127.0.0.1'].includes(location.hostname)) return;
  const base='https://api.github.com/repos/mochizukishinshin/marugameseiko';
  const repo='https://raw.githubusercontent.com/mochizukishinshin/marugameseiko/';
  const status=document.getElementById('hosted-status');
  const root=document.getElementById('hosted-drafts');
  const btn=document.getElementById('hosted-refresh');
  if(!status||!root||!btn)return;
  const node=(name,txt,cls)=>{const e=document.createElement(name);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
  const request=async url=>{
    const r=await fetch(url,{headers:{'Accept':'application/vnd.github+json'}});
    if(!r.ok)throw Error('GitHubとの通信に失敗しました（'+r.status+'）');
    return r.json();
  };
  const validSrc=s=>typeof s==='string'&&/^\/marugameseiko\/assets\/images\/blog\/[a-z0-9-]+\.(?:png|webp|jpe?g|avif|svg)$/.test(s);
  const pic=(src,alt,caption,branch)=>{
    if(!validSrc(src))return node('p','画像は未設定です','warn');
    const figure=node('figure');figure.style.cssText='margin:16px 0';
    const img=node('img');img.src=repo+encodeURIComponent(branch)+'/assets/images/blog/'+encodeURIComponent(src.split('/').at(-1));
    img.alt=alt||'記事の参考画像';img.loading='lazy';img.style.cssText='display:block;width:100%;max-width:590px;height:auto;border-radius:12px';
    figure.append(img);
    if(caption){const cap=node('figcaption',caption,'muted');cap.style.cssText='font-size:14px;margin-top:6px';figure.append(cap)}
    return figure;
  };
  const sectionKeys=[['theme','健康上のテーマ'],['background','なぜ起こるのか・背景'],['dailyPoints','日常生活で意識すること'],['actions','今日からできること'],['cautions','注意点'],['summary','まとめ']];
  function render(post,branch,prurl){
    const a=node('article',undefined,'article');
    a.append(node('span','公開前・承認待ち','pill'),node('h3',post.title),node('p',post.description||'','muted'));
    if(post.imageStatus!=='ready')a.append(node('p','画像が揃っていません。','warn'));
    else a.append(pic(post.image,post.imageAlt,'表紙画像（イメージ）',branch));
    const d=node('details');d.append(node('summary','本文・参考資料・挿絵を見る'));
    d.append(node('h4','導入'),node('p',post.introduction||'','prose'));
    for(const [k,label] of sectionKeys){
      d.append(node('h4',label),node('p',post.sections?.[k]||'','prose'));
      for(const image of post.images||[])if(image.afterSection===k)d.append(pic(image.src,image.alt,image.caption||'挿絵（イメージ）',branch));
    }
    d.append(node('h4','参考情報・出典'));
    const ul=node('ul');
    for(const s of post.sources||[]){
      if(!/^https:\/\//.test(s.url||''))continue;
      const li=node('li'),link=node('a',s.title||s.url);
      link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';
      li.append(link,node('span',' （確認日：'+(s.checkedAt||'不明')+'）','muted'));ul.append(li);
    }
    d.append(ul);a.append(d);
    const link=node('a','GitHubの原稿を確認する');link.href=prurl;link.target='_blank';link.rel='noopener noreferrer';a.append(link);
    return a;
  }
  async function refresh(){
    btn.disabled=true;status.textContent='承認待ち原稿を読み込んでいます…';
    try{
      const prs=(await request(base+'/pulls?state=open&per_page=60')).filter(x=>x.head?.ref?.startsWith('health-blog-draft/'));
      const posts=[];
      for(const pr of prs){
        const files=await request(base+'/pulls/'+pr.number+'/files?per_page=100');
        const jsons=files.filter(f=>f.status==='added'&&/^content\/blog\/posts\/[a-z0-9-]+\.json$/.test(f.filename));
        for(const file of jsons){
          const raw='https://raw.githubusercontent.com/mochizukishinshin/marugameseiko/'+encodeURIComponent(pr.head.ref)+'/'+file.filename;
          try{const r=await fetch(raw);if(!r.ok)continue;const p=await r.json();if(p.status==='draft')posts.push({post:p,branch:pr.head.ref,prurl:pr.html_url})}catch{}
        }
      }
      posts.sort((a,b)=>a.post.title.localeCompare(b.post.title,'ja'));
      root.replaceChildren(...(posts.length?posts.map(p=>render(p.post,p.branch,p.prurl)):[node('p','承認待ちの原稿はありません。','muted')]));
      status.textContent='承認待ち：'+posts.length+'本。記事の承認と予約はMacの管理画面で行えます。';
    }catch(e){status.textContent='読み込みに失敗しました：'+e.message}
    finally{btn.disabled=false}
  }
  btn.addEventListener('click',refresh);refresh();
})();
