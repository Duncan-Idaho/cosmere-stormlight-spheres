// `npm run recette` : ouvre le monde de recette et le laisse en marche. Rouvert, il garde l'état laissé par l'humain.
import { expect, test } from '@playwright/test';
import { ENCOUNTERS_ID, GM, PLAYER } from './content';
import { fetchSocle } from './dependances';
import { openInstance } from './instance';
import { connecter, quitter } from './kit/foundry.mjs';
import { addGuide, resetScenarios, SCENARIOS } from './scenarios';
import { seedWorld, setModules, skipReleaseNotes } from './seed';

test('monde de recette', async ({ browser }) => {
  // Advanced Encounters exige le socle, que le manifeste du lanceur n'installe pas.
  const socle = await fetchSocle();
  const { url, stop } = openInstance('csph-recette', ['dist', 'tests/e2e/modules/handbook', socle]);
  try {
    const gm = await connecter(browser, url, GM, { canvas: true });
    await setModules([gm.page], [ENCOUNTERS_ID]);
    await skipReleaseNotes(gm.page);
    if (!(await gm.page.evaluate(() => game.actors.size))) {
      await seedWorld(gm.page);
      await resetScenarios(gm.page);
      await addGuide(gm.page);
    }
    // Monde d'avant un nouveau scénario : on garde son état, et on met à jour journal et macro.
    const missing = await gm.page.evaluate(
      (names: string[]) => names.filter((name) => !game.actors.getName(name)),
      SCENARIOS.map((s) => s.name),
    );
    if (missing.length) {
      await addGuide(gm.page);
      console.log(
        `\nScénarios nouveaux (${missing.join(', ')}) : lancer la macro 1 du MJ pour les créer.`,
      );
    }
    expect(await gm.page.evaluate(() => game.actors.size)).toBeGreaterThan(0);
    await quitter(gm);
  } catch (error) {
    stop();
    throw error;
  }
  console.log(
    `\nMonde de recette : ${url}/join\nUtilisateurs sans mot de passe : ${GM}, ${PLAYER}.\n`,
  );
});
