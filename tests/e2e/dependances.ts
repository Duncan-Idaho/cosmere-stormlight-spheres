// Modules de Duncan-Idaho : l'instance du service n'a pas les versions visées. Chaque release visée est téléchargée
// une fois dans .cache/, somme SHA256 vérifiée, puis liée dans l'instance.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENCOUNTERS_ID, SOCLE_ID, VEILED_ID } from './content';

/** Versions visées par le banc (CLAUDE.md, « Versions visées ») ; sommes données par les pages des releases. */
export const ENCOUNTERS = {
  version: '2.0.0',
  sha256: '484d7d981d1cb25e9e5f9b50028afc07866936856030c422fc86fff77d3eee5c',
};
export const VEILED = {
  version: '0.1.4',
  sha256: '0111168cd76258222eb2837a0d3601eb2fd8658398ba139bf644792e75e62764',
};

export const SOCLE = {
  version: '1.1.0',
  sha256: '49d847cff695d6d7f8438e856aa6595db0ee2fef1d1b5b52ccc8e50b6ff33a9c',
};

export function fetchSocle(): Promise<string> {
  return fetchModule(SOCLE_ID, SOCLE, `v${SOCLE.version}`, 'module.zip');
}

export function fetchEncounters(): Promise<string> {
  const tag = `release-${ENCOUNTERS.version}`;
  return fetchModule(ENCOUNTERS_ID, ENCOUNTERS, tag, `${ENCOUNTERS_ID}-${tag}.zip`);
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
