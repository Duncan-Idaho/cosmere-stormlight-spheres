// Instance du monde de recette de l'humain (tests/e2e/lanceur/instance.ps1) : lancement, port, arrêt par pid. Le banc,
// lui, passe par le service de bancs, qui efface son instance à la fin.
// Les données restent sous la racine du lanceur (FOUNDRY_TEST_ROOT), jamais dans le profil Foundry de la machine.
// Sur le modèle de Duncan-Idaho/cosmere-encounter-hud (tests/e2e/instance.ts).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { WORLD } from './content';

const LAUNCHER = path.resolve('tests/e2e/lanceur/instance.ps1');

let root: string | undefined;
/** Racine des instances, telle que le lanceur la retient. */
const testRoot = () =>
  (root ??= execFileSync('pwsh', launcherCommand('racine'), { encoding: 'utf8' }).trim());

/** Dossier de l'instance : données Foundry, journal, fiche du serveur. */
const instanceFolder = (name: string) => path.join(testRoot(), 'instances', name);

export interface Instance {
  name: string;
  url: string;
  /** Arrête le serveur par son pid ; l'instance reste sur le disque pour le débogage. */
  stop(): void;
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** Commande PowerShell qui appelle le lanceur ; -Command et non -File : -File ne passe pas un tableau à -Module. */
const launcherCommand = (args: string) => [
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  `[Console]::OutputEncoding = [Text.UTF8Encoding]::new(); $ErrorActionPreference = 'Stop'; & ${quote(LAUNCHER)} ${args}`,
];

function runInstanceScript(args: string): void {
  execFileSync('pwsh', launcherCommand(args), { stdio: 'inherit', timeout: 600_000 });
}

/** Ouvre une instance sans jamais l'effacer (recette de l'humain) ; déjà lancée, elle est reprise. */
export function openInstance(name: string, modules: string[]): Instance {
  const nameArg = `-Nom ${quote(name)}`;
  const stop = () => {
    runInstanceScript(`arreter ${nameArg}`);
  };
  try {
    // La licence signée de la racine suffit ; le fichier de secrets ne sert qu'à la première activation.
    const secrets = process.env.FOUNDRY_SECRETS_FILE
      ? ` -Secrets ${quote(path.resolve(process.env.FOUNDRY_SECRETS_FILE))}`
      : '';
    const list = modules.map((dir) => quote(path.resolve(dir))).join(',');
    // Sans module à lier : instance nue.
    const link = list ? ` -Module ${list}` : '';
    runInstanceScript(`lancer ${nameArg} -Monde ${quote(WORLD)}${link}${secrets}`);

    const record = path.join(instanceFolder(name), 'instance.json');
    const { port } = JSON.parse(readFileSync(record, 'utf8')) as { port: number };
    return { name, url: `http://127.0.0.1:${port}`, stop };
  } catch (error) {
    stop();
    throw error;
  }
}
