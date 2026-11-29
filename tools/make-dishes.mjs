// Make the dish photos listed in assets-src/ai/dishes.json, one seed at a time, until the free allowance runs out.
// usage: node tools/make-dishes.mjs [--seed N[,N...]] [art ...]   (no names: every dish that has no image yet)
//        node tools/make-dishes.mjs --jobs <jobs.json> [--seed N[,N...]] [art ...]
// --seed makes only those seeds, so one photo per dish comes first and second choices later.
// --jobs writes the same prompts as a job list for Kaggle's free GPU instead (names <art>-k<seed>), for
// D:/ANOJ/90-Dev-Tools/skill-factory/skills/ai/ai-product-photos/scripts/kaggle-run.mjs zimage <jobs.json> <outDir>.
// Uses tools/gradio-call.mjs (the Z-Image-Turbo demo Space) with Anoj's Hugging Face token from
// %USERPROFILE%\keys\shared\huggingface.key (never printed). Each call reserves 60 s of the free daily ZeroGPU
// allowance: about 10 images a day.
// Results land in assets-src/ai/dishes/<art>-<seed>.png. Check each by eye (the dish must match the shop's real one;
// a chilli has ONE stem and a pointed tip), then: python tools/cutout.py <png> <out.png> and export to
// src/img/dishes/<art>.webp (900 px wide, WebP q84), and rebuild.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(join(ROOT, 'assets-src', 'ai', 'dishes.json'), 'utf8'));
const OUT = join(ROOT, 'assets-src', 'ai', 'dishes');
const ARGS = join(OUT, 'args');
mkdirSync(ARGS, { recursive: true });
const argv = process.argv.slice(2);
const seedAt = argv.indexOf('--seed');
const seedOnly = seedAt >= 0 ? argv[seedAt + 1].split(',').map(Number) : null;
const jobsAt = argv.indexOf('--jobs');
const jobsFile = jobsAt >= 0 ? argv[jobsAt + 1] : null;
const only = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const [width, height] = spec.size.match(/\d+/g).map(Number);
const jobs = [];

for (const d of spec.dishes) {
  if (only.length && !only.includes(d.art)) continue;
  if (!only.length && existsSync(join(ROOT, 'src', 'img', 'dishes', `${d.art}.webp`))) continue;
  for (const seed of seedOnly || d.seeds) {
    const prompt = `${spec.style} ${d.prompt.replaceAll('{chilli}', spec.chilli)}`;
    if (jobsFile) { jobs.push({ name: `${d.art}-k${seed}`, prompt, seed, width, height }); continue; }
    const out = join(OUT, `${d.art}-${seed}`);
    if (existsSync(`${out}.png`)) continue;
    const argsFile = join(ARGS, `${d.art}-${seed}.json`);
    writeFileSync(argsFile, JSON.stringify([prompt, spec.size, seed, 8, 3, false, []]));
    try {
      const log = execFileSync(process.execPath, [join(ROOT, 'tools', 'gradio-call.mjs'), spec.model, 'generate', argsFile, out], { encoding: 'utf8' });
      process.stdout.write(log);
    } catch (e) {
      console.log(`${d.art}-${seed}: stopped (${(e.stdout || e.message).trim().slice(0, 160)})`);
      console.log('The free allowance is probably used up for today; run this again after it resets.');
      process.exit(0);
    }
  }
}
if (jobsFile) {
  writeFileSync(jobsFile, JSON.stringify(jobs, null, 1));
  console.log(`${jobs.length} jobs in ${jobsFile}`);
} else console.log('Done. Check every image by eye before cutting it out.');
