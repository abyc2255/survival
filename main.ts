// Embervale hand-in: copy the game and its screenshots into the output
// directory and write the dossier the kit library builds from them.
// Runs on plain Node 22 with the standard library only; no network, no
// install step. Run twice and the output is byte for byte the same.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(repoRoot, { text_max_bytes: 163840 });
writeFileSync(join(outDir, 'dossier.json'), dossier);

const gameEntries = readdirSync(join(outDir, 'game'), { recursive: true }).length;
const shotEntries = readdirSync(join(outDir, 'screenshots'), { recursive: true }).length;
console.log(`Embervale handed in to ${outDir} (${gameEntries} game entries, ${shotEntries} screenshots)`);
