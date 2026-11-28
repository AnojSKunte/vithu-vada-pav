// Generate images through a public Hugging Face Space's Gradio API (no account, no key).
// usage: node gen-hf.mjs <spaceBaseUrl> <jobs.json> <outDir> [--info]
import fs from 'node:fs';
import path from 'node:path';
const [,, base, jobsFile, outDir, flag] = process.argv;
const info = await (await fetch(`${base}/gradio_api/info`, { signal: AbortSignal.timeout(60000) })).json();
const ep = info.named_endpoints['/infer'];
if (!ep) { console.log('endpoints:', Object.keys(info.named_endpoints)); process.exit(1); }
if (flag === '--info') { console.log(JSON.stringify(ep.parameters.map(p => [p.parameter_name, p.parameter_default]))); }
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
for (const j of jobs) {
  const data = ep.parameters.map(p => {
    const n = p.parameter_name;
    if (n === 'prompt') return j.prompt;
    if (n === 'seed') return j.seed ?? 7;
    if (n === 'randomize_seed') return false;
    if (n === 'width') return j.w ?? 1024;
    if (n === 'height') return j.h ?? 1024;
    if (n in (j.extra || {})) return j.extra[n];
    return p.parameter_default;
  });
  const t0 = Date.now();
  try {
    const r1 = await fetch(`${base}/gradio_api/call/infer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data }), signal: AbortSignal.timeout(60000) });
    const { event_id } = await r1.json();
    const sse = await (await fetch(`${base}/gradio_api/call/infer/${event_id}`, { signal: AbortSignal.timeout(240000) })).text();
    const m = sse.match(/event: complete\s*\ndata: (.*)/);
    if (!m) { console.log(`${j.name}: no result: ${sse.slice(-400).replace(/\s+/g, ' ')}`); continue; }
    const out = JSON.parse(m[1]);
    const img = out[0];
    const url = img.url || `${base}/gradio_api/file=${img.path}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    const type = res.headers.get('content-type') || '';
    const buf = Buffer.from(await res.arrayBuffer());
    const ext = type.includes('png') ? 'png' : type.includes('jpeg') ? 'jpg' : 'webp';
    fs.writeFileSync(path.join(outDir, `${j.name}.${ext}`), buf);
    console.log(`${j.name}: ok ${type} ${(buf.length/1024).toFixed(0)} KB in ${((Date.now()-t0)/1000).toFixed(1)} s`);
  } catch (e) { console.log(`${j.name}: ${e.name} ${e.message}`); }
}
