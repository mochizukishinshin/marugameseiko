import {readFile,readdir,access} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const files=(await readdir(path.join(root,'content/blog/posts'))).filter(n=>n.endsWith('.json'));
let count=0;
for(const f of files){
 const p=JSON.parse(await readFile(path.join(root,'content/blog/posts',f),'utf8'));
 if(p.status!=='draft'||p.imageStatus!=='ready')continue;
 if(!p.imageAlt||!p.imageFilename)throw Error(f+': image metadata is missing');
 if(!/^\/marugameseiko\/assets\/images\/blog\/[a-z0-9-]+\.(?:svg|png|jpe?g|webp|avif)$/.test(p.image))throw Error(f+': unexpected image path');
 if(path.posix.basename(p.image)!==p.imageFilename)throw Error(f+': filename does not match image path');
 const relative=p.image.slice('/marugameseiko/'.length);
 await access(path.join(root,relative));
 count++;
}
console.log('Verified blog cover assets: '+count);
