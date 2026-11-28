// Call any public Hugging Face Space (Gradio) endpoint, uploading local images and saving the output files.
// usage: node gradio-call.mjs <spaceBaseUrl> </endpoint> <args.json> <outPrefix>
//   args.json is the list of input values in the endpoint's order. Special values:
//     "@file:C:/path/img.png"         -> the file is uploaded and passed as a Gradio file
//     {"@gallery": ["a.png", "b.png"]} -> a gallery input: [{image: file, caption: null}, ...]
// Uses %USERPROFILE%\keys\shared\huggingface.key when it exists (free-account ZeroGPU quota). Never prints it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [base, epArg, argsFile, outPrefix] = process.argv.slice(2);
const endpoint = '/' + epArg.replace(/^.*[/]/, ''); // pass 'generate', not '/generate': Git Bash rewrites leading slashes
const tf = path.join(os.homedir(), 'keys', 'shared', 'huggingface.key');
const token = fs.existsSync(tf) ? fs.readFileSync(tf, 'utf8').trim() : '';
const auth = token ? { authorization: `Bearer ${token}` } : {};

const sticky = {};
const jar = new Map();
function keepCookies(res) {
  for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
  if (jar.size) sticky.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function upload(file) {
  const fd = new FormData();
  fd.append('files', new Blob([fs.readFileSync(file)]), path.basename(file));
  const r = await fetch(`${base}/gradio_api/upload`, { method: 'POST', headers: { ...auth, ...sticky }, body: fd, signal: AbortSignal.timeout(120000) });
  keepCookies(r);
  if (!r.ok) throw new Error(`upload ${r.status} ${await r.text()}`);
  const [p] = await r.json();
  return { path: p, orig_name: path.basename(file), meta: { _type: 'gradio.FileData' } };
}
async function resolve(v) {
  if (typeof v === 'string' && v.startsWith('@file:')) return upload(v.slice(6));
  if (v && typeof v === 'object' && Array.isArray(v['@gallery'])) {
    const out = [];
    for (const f of v['@gallery']) out.push({ image: await upload(f), caption: null });
    return out;
  }
  return v;
}

const data = [];
for (const v of JSON.parse(fs.readFileSync(argsFile, 'utf8'))) data.push(await resolve(v));

const t0 = Date.now();
const call = `${base}/gradio_api/call${endpoint}`;
const r1 = await fetch(call, { method: 'POST', headers: { 'content-type': 'application/json', ...auth, ...sticky }, body: JSON.stringify({ data }), signal: AbortSignal.timeout(120000) });
keepCookies(r1);
const { event_id } = await r1.json();
// Busy Spaces run several copies; the result lives only on the copy that took the job, so send its cookie back.
const sse = await (await fetch(`${call}/${event_id}`, { headers: { ...auth, ...sticky }, signal: AbortSignal.timeout(600000) })).text();
const m = sse.match(/event: complete\s*\ndata: (.*)/);
if (!m) { console.log(`${path.basename(outPrefix)}: no result: ${sse.slice(-300).replace(/\s+/g, ' ')}`); process.exit(2); }
const out = JSON.parse(m[1]);

const files = [];
(function walk(x) {
  if (!x || typeof x !== 'object') return;
  if (Array.isArray(x)) return x.forEach(walk);
  if ((x.url || x.path) && (x.meta?._type === 'gradio.FileData' || x.url)) { files.push(x); return; }
  Object.values(x).forEach(walk);
})(out);
fs.mkdirSync(path.dirname(outPrefix), { recursive: true });
let n = 0;
for (const f of files) {
  const url = f.url || `${base}/gradio_api/file=${f.path}`;
  const res = await fetch(url, { headers: { ...auth, ...sticky }, signal: AbortSignal.timeout(120000) });
  const type = res.headers.get('content-type') || '';
  const ext = type.includes('png') ? 'png' : type.includes('jpeg') ? 'jpg' : type.includes('webp') ? 'webp' : 'bin';
  const buf = Buffer.from(await res.arrayBuffer());
  const name = `${outPrefix}${files.length > 1 ? `-${++n}` : ''}.${ext}`;
  fs.writeFileSync(name, buf);
  console.log(`${path.basename(name)}: ${(buf.length / 1024).toFixed(0)} KB`);
}
const extras = JSON.stringify(out, (k, v) => (v && typeof v === 'object' && (v.url || v.path)) ? undefined : v);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s; other outputs: ${extras.slice(0, 200)}`);
