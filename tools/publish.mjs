// Build the site and publish dist/ to the gh-pages branch, which GitHub Pages serves.
// usage: npm run deploy         (only with Anoj's yes: the preview link is public, though not indexed)
// The branch holds one commit of built files and is replaced each time; the source lives on main.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const git = (args, cwd = ROOT) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();

execFileSync(process.execPath, [join(ROOT, 'build.mjs')], { cwd: ROOT, stdio: 'inherit' });
const remote = git(['remote', 'get-url', 'origin']);
const name = git(['config', 'user.name']);
const email = git(['config', 'user.email']);
const source = git(['rev-parse', '--short', 'HEAD']);

writeFileSync(join(DIST, '.nojekyll'), ''); // serve files as they are
rmSync(join(DIST, '.git'), { recursive: true, force: true });
git(['init', '-q', '-b', 'gh-pages'], DIST);
git(['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'add', '-A'], DIST);
git(['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '-m', `Publish the preview built from ${source}`], DIST);
git(['push', '-q', '-f', remote, 'gh-pages'], DIST);
rmSync(join(DIST, '.git'), { recursive: true, force: true });
console.log(`Published ${source} to gh-pages. GitHub Pages updates in a minute or two.`);
