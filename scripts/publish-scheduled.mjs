// Reviewed, scheduled health articles only. No AI text is published without approval.
import { readFile, readdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const postDir = path.join(root, "content/blog/posts");
const now = new Date();
const todayJST = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
const nowMillis = now.getTime();
const categories = JSON.parse(await readFile(path.join(root, "content/blog/categories.json"),"utf8"));
const allowed = new Set(categories.map(c => c.name));
let count = 0;

for (const filename of (await readdir(postDir)).filter(n => n.endsWith(".json")).sort()) {
  const file = path.join(postDir, filename);
  const post = JSON.parse(await readFile(file, "utf8"));
  if (post.status !== "approved") continue;
  if (!post.scheduledAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(post.scheduledAt)) {
    throw new Error(filename + ": scheduledAt must be ISO date/time +09:00, e.g. 2027-01-04T09:00:00+09:00");
  }
  const due = Date.parse(post.scheduledAt);
  if (!Number.isFinite(due)) throw new Error(filename + ": invalid scheduledAt");
  if (due > nowMillis) continue;
  if (!post.reviewedBy || !/^\d{4}-\d{2}-\d{2}$/.test(post.reviewedAt || "")) {
    throw new Error(filename + ": an identified human reviewer and reviewedAt are required");
  }
  if (!allowed.has(post.category)) throw new Error(filename + ": invalid category");
  for (const key of ["slug","title","description","introduction","image","imageAlt","imageFilename"]) {
    if (!post[key] || typeof post[key] !== "string") throw new Error(filename + ": missing " + key);
  }
  for (const key of ["theme","background","dailyPoints","actions","cautions","summary"]) {
    if (!post.sections?.[key] || post.sections[key].length < 20) throw new Error(filename + ": inadequate " + key);
  }
  if (!Array.isArray(post.sources) || post.sources.length === 0 ||
      post.sources.some(s => !s.title || !/^https:\/\//.test(s.url) || !/^\d{4}-\d{2}-\d{2}$/.test(s.checkedAt || ""))) {
    throw new Error(filename + ": at least one reviewed HTTPS reference with checkedAt is required");
  }
  if (!post.image.startsWith("/marugameseiko/assets/") ||
      path.posix.basename(post.image) !== post.imageFilename) throw new Error(filename + ": image mismatch");
  await access(path.join(root, post.image.replace(/^\/marugameseiko\//,"")));
  if (!Array.isArray(post.images) || post.images.length < 1 || post.images.length > 2) {
    throw new Error(filename + ": 1–2 inline images required; 2–3 including cover");
  }
  const placements = new Set();
  for (const img of post.images) {
    if (!img || typeof img.src !== "string" || !/^\/marugameseiko\/assets\/images\/blog\/[a-z0-9-]+\.(?:png|jpe?g|webp|avif|svg)$/.test(img.src) ||
        typeof img.alt !== "string" || !img.alt.trim() ||
        !["background","dailyPoints","actions","summary"].includes(img.afterSection) ||
        placements.has(img.afterSection) || img.src === post.image) {
      throw new Error(filename + ": invalid inline image/placement");
    }
    placements.add(img.afterSection);
    await access(path.join(root,img.src.replace(/^\/marugameseiko\//,"")));
  }
  if (["必ず治る","絶対に改善する","薬は必要ない","病院へ行く必要はない"].some(x => JSON.stringify(post).includes(x))) {
    throw new Error(filename + ": unsupported medical claim");
  }
  post.status = "published";
  post.publishedAt = todayJST;
  post.updatedAt = todayJST;
  await writeFile(file, JSON.stringify(post,null,2) + "\n");
  console.log("Published: " + post.slug);
  count++;
}
console.log("Newly published: " + count);
