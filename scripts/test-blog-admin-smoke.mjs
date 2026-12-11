// Read-only integration smoke test for the local blog review server.
// Run only in CI with a read-only GH_TOKEN and the server listening on 127.0.0.1:4187.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4187';
const session=await fetch(base+'/api/session');
assert.equal(session.status,200,'admin session endpoint');
const queue=await fetch(base+'/api/queue');
assert.equal(queue.status,200,'admin queue endpoint');
const q=await queue.json();
assert(Array.isArray(q.drafts)&&Array.isArray(q.approved)&&Array.isArray(q.published),'queue arrays');
const candidates=q.drafts.filter(p=>p.imageStatus==='ready'&&Array.isArray(p.images)&&p.images.length>=1&&p.images.length<=2);
for(const p of candidates){
 const images=[p.imageFilename,...p.images.map(x=>x.src?.split('/').pop())];
 for(const file of images){
  assert(file&&/^[a-z0-9-]+\.(?:webp|png|jpe?g|avif|svg)$/.test(file),'image filename');
  const link=base+'/api/draft-image?branch='+encodeURIComponent(p.branch)+'&file='+encodeURIComponent(file);
  const res=await fetch(link);
  assert.equal(res.status,200,'image preview for '+file);
  const bytes=Buffer.from(await res.arrayBuffer());
  assert(bytes.length>1000,'nonempty image data for '+file);
  if(file.endsWith('.webp')){
   assert.equal(res.headers.get('content-type'),'image/webp');
   assert.equal(bytes.subarray(0,4).toString('ascii'),'RIFF');
   assert.equal(bytes.subarray(8,12).toString('ascii'),'WEBP');
  }
  console.log('Preview OK: '+file+' ('+bytes.length+' bytes)');
 }
}
console.log('Blog admin API OK; checked '+candidates.length+' ready draft(s).');
