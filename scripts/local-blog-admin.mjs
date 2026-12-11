import{createServer}from'node:http';
import{readFile}from'node:fs/promises';
import{execFileSync}from'node:child_process';
import{randomBytes}from'node:crypto';
import{dirname,join,resolve,extname}from'node:path';
import{fileURLToPath}from'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),repo='mochizukishinshin/marugameseiko',port=4187,csrf=randomBytes(32).toString('hex');
function gh(endpoint,method='GET',data){
 try{const args=['api','--method',method,endpoint,'-H','Accept: application/vnd.github+json'];if(data!==undefined)args.push('--input','-');return JSON.parse(execFileSync('gh',args,{encoding:'utf8',input:data===undefined?undefined:JSON.stringify(data),timeout:60000,maxBuffer:12000000,stdio:['pipe','pipe','pipe']}))}
 catch(e){throw Error('GitHub認証または通信に失敗しました。gh auth loginを確認してください。 '+String(e.stderr||e.message).slice(0,120))}
}
function readPost(path,ref){const x=gh('/repos/'+repo+'/contents/'+path+'?ref='+encodeURIComponent(ref));return{post:JSON.parse(Buffer.from(x.content.replace(/\s/g,''),'base64').toString('utf8')),sha:x.sha}}
const base='/repos/'+repo,pattern=/^content\/blog\/posts\/[a-z0-9-]+\.json$/;
const jst=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
async function queue(){
 const prs=gh(base+'/pulls?state=open&per_page=60'),drafts=[];
 for(const p of prs.filter(x=>x.head?.ref?.startsWith('health-blog-draft/'))){
  for(const file of gh(base+'/pulls/'+p.number+'/files?per_page=100').filter(x=>x.status==='added'&&pattern.test(x.filename))){
   try{const {post,sha}=readPost(file.filename,p.head.ref);if(post.status==='draft')drafts.push({slug:post.slug,title:post.title,category:post.category,description:post.description,introduction:post.introduction,sections:post.sections,sources:post.sources,imageStatus:post.imageStatus,imageAlt:post.imageAlt,imageFilename:post.imageFilename,images:post.images||[],branch:p.head.ref,sha})}
   catch(e){drafts.push({title:file.filename,error:e.message})}
  }
 }
 const approved=[],published=[];
 for(const f of gh(base+'/contents/content/blog/posts?ref=main').filter(x=>x.name.endsWith('.json'))){
  try{const p=readPost(f.path,'main').post;const row={slug:p.slug,title:p.title,scheduledAt:p.scheduledAt||'',publishedAt:p.publishedAt||''};if(p.status==='approved')approved.push(row);if(p.status==='published')published.push(row)}catch{}
 }
 const registered=new Set([...approved,...published].map(x=>x.slug));
 return{drafts:drafts.filter(x=>!registered.has(x.slug)),approved,published};
}
function verify(p,branch){
 if(p.status!=='draft')throw Error('承認待ちの記事ではありません');
 for(const k of ['slug','title','description','introduction','image','imageAlt','imageFilename'])if(!p[k])throw Error(k+'が不足しています');
 for(const k of ['theme','background','dailyPoints','actions','cautions','summary'])if((p.sections?.[k]||'').length<20)throw Error(k+'の本文が不足しています');
 if(!p.sources?.length||p.sources.some(s=>!s.title||!/^https:\/\//.test(s.url)||! /^\d{4}-\d{2}-\d{2}$/.test(s.checkedAt||'')))throw Error('出典と確認日が不足しています');
 if(['必ず治る','絶対に改善する','薬は必要ない','病院へ行く必要はない'].some(s=>JSON.stringify(p).includes(s)))throw Error('医療表現を確認してください');
 if(p.imageStatus!=='ready'||!p.image.startsWith('/marugameseiko/assets/')||p.image.split('/').pop()!==p.imageFilename)throw Error('記事画像が未設定です');
 if(!Array.isArray(p.images)||p.images.length<1||p.images.length>2)throw Error('本文の挿絵が1〜2枚必要です（表紙と合わせて2〜3枚）');
 const placements=new Set();
 const allImages=[p.image];
 for(const item of p.images){
  if(!item||typeof item.src!=='string'||!/^\/marugameseiko\/assets\/images\/blog\/[a-z0-9-]+\.(?:png|jpe?g|webp|avif|svg)$/.test(item.src)||
     typeof item.alt!=='string'||!item.alt.trim()||!['background','dailyPoints','actions','summary'].includes(item.afterSection)||
     placements.has(item.afterSection)||allImages.includes(item.src))throw Error('挿絵の配置・説明・ファイル名が不正です');
  placements.add(item.afterSection);allImages.push(item.src);
 }
 for(const image of allImages){
   const target=image.replace(/^\/marugameseiko\//,'');
   try{const x=gh(base+'/contents/'+target+'?ref='+encodeURIComponent(branch));if(x.type!=='file'||x.size>3000000)throw Error('画像の形式または容量が不正です')}
   catch(e){if(!String(e.message||e).includes('404'))throw e;const x=gh(base+'/contents/'+target+'?ref=main');if(x.type!=='file')throw Error('画像が存在しません')}
 }
}
async function approve(q){
 if(!q||!/^[a-z0-9-]+$/.test(q.slug||'')||!/^health-blog-draft\/[a-z0-9-]+$/.test(q.branch||'')||!/^[a-f0-9]{40}$/.test(q.sha||''))throw Error('記事IDまたは承認対象が不正です');
 if(!/^\d{4}-\d{2}-\d{2}T08:00:00\+09:00$/.test(q.scheduledAt||'')||Date.parse(q.scheduledAt)<Date.now()+60000)throw Error('未来の日本時間8:00を選択してください');
 if(!gh(base+'/pulls?state=open&per_page=100').some(p=>p.head.ref===q.branch))throw Error('原稿ブランチが見つかりません');
 const path='content/blog/posts/'+q.slug+'.json',v=readPost(path,q.branch);
 if(v.sha!==q.sha||v.post.slug!==q.slug)throw Error('原稿が更新されました。一覧を再取得してください');
 verify(v.post,q.branch);
 const current=await queue();
 if([...current.approved,...current.published].some(p=>p.slug===q.slug))throw Error('この記事は登録済みです');
 if(current.approved.some(p=>p.scheduledAt===q.scheduledAt))throw Error('予約日時が重複しています');
 const reviewer=gh('/user').login;if(!reviewer)throw Error('承認者を確認できません');
 for(const src of [v.post.image,...v.post.images.map(i=>i.src)]){
  const imagePath=src.replace(/^\/marugameseiko\//,'');
  const original=gh(base+'/contents/'+imagePath+'?ref='+encodeURIComponent(q.branch));
  if(original.type!=='file'||original.encoding!=='base64'||original.size>3000000)throw Error('画像ファイルが不正です: '+imagePath);
  let present;
  try{present=gh(base+'/contents/'+imagePath+'?ref=main')}catch(e){if(!String(e.message).includes('404'))throw e}
  if(present&&present.sha!==original.sha)throw Error('公開先に同名の異なる画像があります: '+imagePath);
  if(!present)gh(base+'/contents/'+imagePath,'PUT',{branch:'main',message:'Add reviewed article illustration for '+q.slug,content:original.content.replace(/\s/g,'')});
 }
 const post={...v.post,status:'approved',reviewedBy:reviewer,reviewedAt:jst(),scheduledAt:q.scheduledAt};
 const r=gh(base+'/contents/'+path,'PUT',{branch:'main',message:'Approve health blog '+q.slug,content:Buffer.from(JSON.stringify(post,null,2)+'\n').toString('base64')});
 return{ok:true,commit:r.commit?.sha};
}
createServer(async(req,res)=>{
 const send=(code,obj)=>{res.writeHead(code,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(obj))};
 try{
  if(!['127.0.0.1:4187','localhost:4187'].includes(req.headers.host))return send(403,{error:'Invalid host'});
  const url=new URL(req.url,'http://127.0.0.1:4187');
  if(url.pathname==='/api/session')return send(200,{csrf,authenticated:!!gh('/user').login});
  if(url.pathname==='/api/queue'){const v=await queue();return send(200,{...v,counts:{drafts:v.drafts.length,approved:v.approved.length,published:v.published.length}})}
  if(url.pathname==='/api/draft-image'){
   const branch=url.searchParams.get('branch')||'',file=url.searchParams.get('file')||'';
   if(!/^health-blog-draft\/[a-z0-9-]+$/.test(branch)||!/^[a-z0-9-]+\.(?:svg|png|jpg|jpeg|webp)$/.test(file))return send(400,{error:'Invalid draft image'});
   const x=gh(base+'/contents/assets/images/blog/'+file+'?ref='+encodeURIComponent(branch));
   if(x.size>3000000||x.encoding!=='base64')return send(400,{error:'Invalid image size'});
   const data=Buffer.from(x.content.replace(/\s/g,''),'base64');
   const ext=file.slice(file.lastIndexOf('.')+1);
   const mime={svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}[ext];
   res.writeHead(200,{'content-type':mime,'cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox"});return res.end(data);
  }
  if(url.pathname==='/api/approve'){
   if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:4187'||req.headers['x-csrf-token']!==csrf)return send(403,{error:'操作元の確認に失敗'});
   let raw='';for await(const c of req){raw+=c;if(raw.length>100000)throw Error('リクエストが大きすぎます')}return send(200,await approve(JSON.parse(raw)));
  }
  if(!['/','/admin/','/admin/index.html','/admin/local.js','/admin/hosted.js'].includes(url.pathname))return send(404,{error:'Not found'});
  const p=url.pathname==='/admin/local.js'?'admin/local.js':url.pathname==='/admin/hosted.js'?'admin/hosted.js':'admin/index.html',body=await readFile(join(root,p));
  res.writeHead(200,{'content-type':extname(p)==='.js'?'application/javascript; charset=utf-8':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"});res.end(body);
 }catch(e){send(500,{error:String(e.message||e).slice(0,350)})}
}).listen(port,'127.0.0.1',()=>console.log('管理画面: http://127.0.0.1:4187/admin/'));
