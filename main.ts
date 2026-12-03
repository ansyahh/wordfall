// Wordfall — make.fun entry program (Node 22, standard library only).
//
// The game lives in game/ as plain static files (game/index.html plus its ES
// modules, no library, no network request) and the screenshots in
// screenshots/. This program hands both in: it copies them into /output and
// writes /output/dossier.json, the summary the judge reads, using the
// vendored make.fun library (vendor/makefun-game.ts, copied unchanged from
// this bounty's kit).
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty (from the kit's reference/gate.json):
// the dossier text cap shapes the bytes; the rest refuse an entry the scorer
// would refuse anyway (more than 4 screenshots, one over 256 KiB, game/ over
// 993 files or 48 MiB, a path under game/ over 1000 bytes). /output itself
// holds at most 1000 entries and 64 MiB, shared by game/, screenshots/ and
// dossier.json, so the caps below leave it room.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

// Walk a directory tree the way buildDossier walks it and list every problem
// it would refuse on, in plain words. buildDossier itself stops at the first
// refusal; this reports all of them so a local run shows everything at once.
function findProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;

  const walk = (path: string, rel: string): void => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`${rel || 'game/'} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        problems.push(`game/${childRel} has a path of ${fmt(Buffer.byteLength(childRel))} bytes (max ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
      }
      gameEntries += 1;
      const st = lstatSync(join(path, entry.name));
      if (st.isDirectory()) walk(join(path, entry.name), childRel);
      else if (st.isFile()) gameBytes += st.size;
      else problems.push(`game/${childRel} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };

  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    walk(gameDir, '');
    if (gameEntries > (caps.game_max_files ?? Infinity)) {
      problems.push(`game/ has ${fmt(gameEntries)} files and directories (max ${fmt(caps.game_max_files ?? 0)})`);
    }
    if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
      problems.push(`game/'s files come to ${fmt(gameBytes)} bytes (max ${fmt(caps.game_max_bytes ?? 0)})`);
    }
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(lstatSync(indexPath).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > maxShots) problems.push(`screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotPath = join(shotsDir, name);
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = findProblems(outDir);
  const lines = [`main.ts: no dossier.json written: buildDossier refuses this entry${found.length === 1 ? ' (1 reason)' : ` (${found.length} reasons)`}:`];
  for (const problem of found) lines.push(`  ${problem}`);
  lines.push(`(buildDossier stopped at the first it met: ${err.message})`);
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
