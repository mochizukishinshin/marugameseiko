import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const dir=path.join(root,'content/blog/posts');
const files=(await readdir(dir)).filter(n=>n.endsWith('.json'));
const prefix='/marugameseiko/assets/images/blog/';
const names=new Set(['background','dailyPoints','actions','summary']);
const validateUrl=(u)=>typeof u==='string'&&
 /^\/marugameseiko\/assets\/images\/blog\/[a-z0-9-]+\.(?:webp|png|jpe?g|avif|svg)$/.test(u);
let count=0,assets=0;
async function requireRealAsset(url,context){
 if(!validateUrl(url))throw Error(context+': invalid asset path');
 const full=path.join(root,url.replace(/^\/marugameseiko\//,''));
 const file=await stat(full);
 if(!file.isFile()||file.size<200)throw Error(context+': empty or missing image');
 assets++;
}
for(const filename of files){
 const post=JSON.parse(await readFile(path.join(dir,filename),'utf8'));
 if(!['draft','approved','published'].includes(post.status)||post.imageStatus!=='ready')continue;
 if(!post.imageAlt||!post.imageFilename||!validateUrl(post.image)||
    path.posix.basename(post.image)!==post.imageFilename)throw Error(filename+': invalid cover');
 await requireRealAsset(post.image,filename+' cover');
 if(!Array.isArray(post.images)||post.images.length<1||post.images.length>2)throw Error(filename+': 1–2 article illustrations required');
 const seen=new Set(),srcs=new Set([post.image]);
 for(const [i,item] of post.images.entries()){
  if(!item?.alt||!item.caption||!names.has(item.afterSection)||
    seen.has(item.afterSection)||srcs.has(item.src))throw Error(filename+': invalid inline image '+i);
  seen.add(item.afterSection);srcs.add(item.src);
  await requireRealAsset(item.src,filename+' illustration '+i);
 }
 count++;
}
console.log('Verified '+count+' ready article(s) and '+assets+' visual assets.');
