// Modules que rien ne sert : Veiled Paths pour le banc, le socle pour la recette (son lanceur ne l'installe pas ; le
// banc, lui, a celui que le service de bancs sert). Chaque release est téléchargée une fois dans .cache/, somme SHA256
// vérifiée, puis liée dans l'instance.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SOCLE_ID, VEILED_ID } from './content';

/** Versions téléchargées (CLAUDE.md, « Versions visées ») ; sommes données par les pages des releases. */
export const VEILED = {
  version: '0.1.6',
  sha256: 'cbde59efdc3489a7fba4b891c1c22c2a9f4abed0e3712033e6e35ca54644caee',
};

export const SOCLE = {
  version: '1.14.0',
  sha256: 'b7c60c43d6d7a05cfac5f57d51b1803124b226bac50c74dacaa193cbbb07bef3',
};

export function fetchSocle(): Promise<string> {
  return fetchModule(SOCLE_ID, SOCLE, `v${SOCLE.version}`, 'module.zip');
}

export function fetchVeiledPaths(): Promise<string> {
  return fetchModule(VEILED_ID, VEILED, `v${VEILED.version}`, 'module.zip');
}

/** Rend le dossier du module, téléchargé au besoin. */
async function fetchModule(
  id: string,
  { version, sha256 }: { version: string; sha256: string },
  tag: string,
  asset: string,
): Promise<string> {
  const folder = path.resolve('.cache', `${id}-${version}`);
  if (existsSync(path.join(folder, 'module.json'))) return folder;

  const url = `https://github.com/Duncan-Idaho/${id}/releases/download/${tag}/${asset}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${id} : ${url} répond ${response.status}`);
  const zip = Buffer.from(await response.arrayBuffer());
  const found = createHash('sha256').update(zip).digest('hex');
  if (found !== sha256) throw new Error(`${id} : somme SHA256 inattendue (${found})`);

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
