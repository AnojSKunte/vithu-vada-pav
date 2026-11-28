// Make the dish photos listed in assets-src/ai/dishes.json, one seed at a time, until the free allowance runs out.
// usage: node tools/make-dishes.mjs [--seed N] [art ...]   (no names: every dish that has no image yet)
// --seed N makes only that seed, so one photo per dish comes first and second choices later.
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
const seedOnly = seedAt >= 0 ? [+argv[seedAt + 1]] : null;
const only = argv.filter((a, i) => !a.startsWith('--') && !(seedAt >= 0 && i === seedAt + 1));

for (const d of spec.dishes) {
  if (only.length && !only.includes(d.art)) continue;
  if (!only.length && existsSync(join(ROOT, 'src', 'img', 'dishes', `${d.art}.webp`))) continue;
  for (const seed of seedOnly || d.seeds) {
    const out = join(OUT, `${d.art}-${seed}`);
    if (existsSync(`${out}.png`)) continue;
    const prompt = `${spec.style} ${d.prompt.replaceAll('{chilli}', spec.chilli)}`;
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
console.log('Done. Check every image by eye before cutting it out.');
