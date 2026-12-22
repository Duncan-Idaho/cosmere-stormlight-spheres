// Advanced Encounters : l'instance du service en a une autre version. La release visée est téléchargée une fois dans
// .cache/, somme SHA256 vérifiée, puis liée à la place de celle de l'instance.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENCOUNTERS_ID } from './content';

/** Version visée par le banc (CLAUDE.md, « Versions visées ») ; somme donnée par la page de la release. */
export const ENCOUNTERS = {
  version: '1.3.1.16',
  sha256: '01652799f58960b412dd24f87ae92bb9542095a2460df28a3c92d126165af291',
};

/** Rend le dossier du module, téléchargé au besoin. */
export async function fetchEncounters(): Promise<string> {
  const { version, sha256 } = ENCOUNTERS;
  const folder = path.resolve('.cache', `${ENCOUNTERS_ID}-${version}`);
  if (existsSync(path.join(folder, 'module.json'))) return folder;

  const tag = `release-${version}`;
  const url = `https://github.com/Duncan-Idaho/${ENCOUNTERS_ID}/releases/download/${tag}/${ENCOUNTERS_ID}-${tag}.zip`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Advanced Encounters : ${url} répond ${response.status}`);
  const zip = Buffer.from(await response.arrayBuffer());
  const found = createHash('sha256').update(zip).digest('hex');
  if (found !== sha256) throw new Error(`Advanced Encounters : somme SHA256 inattendue (${found})`);

  const partial = `${folder}.part`;
  rmSync(partial, { recursive: true, force: true });
  mkdirSync(partial, { recursive: true });
  const archive = path.join(partial, 'module.zip');
  writeFileSync(archive, zip);
  // Le tar de Windows lit les zip ; celui de Git Bash, non.
  const tar = path.join(process.env.SystemRoot ?? '', 'System32', 'tar.exe');
  execFileSync(existsSync(tar) ? tar : 'bsdtar', ['-xf', archive, '-C', partial]);
  rmSync(archive);
  rmSync(folder, { recursive: true, force: true });
  renameSync(partial, folder);
  return folder;
}
