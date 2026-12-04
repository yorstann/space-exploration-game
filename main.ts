// ASTRA SURVEY — the program that hands the game in (Node 22, standard
// library only). It copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json with the vendored make.fun library,
// the summary the judge reads.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for a game entry: dossier text at most 160 KiB, at
// most 4 screenshots of 256 KiB each, game/ at most 993 files and 48 MiB in
// all, no path under game/ over 1000 bytes. buildDossier enforces them and
// refuses with a DossierError naming the first one it meets.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
// Clear only the entries this program owns inside the output dir, never the
// output dir itself: in the grader /output is a mount this program cannot
// remove, so rmSync on it would fail the run.
for (const owned of ['game', 'screenshots', 'dossier.json']) {
  const target = join(out, owned);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`ASTRA SURVEY handed in: game/ + screenshots/ + dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
