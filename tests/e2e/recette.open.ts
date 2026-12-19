// `npm run recette` : ouvre le monde de recette et le laisse en marche. Rouvert, il garde l'état laissé par l'humain.
import { expect, test } from '@playwright/test';
import { ENCOUNTERS_ID, GM, PLAYER } from './content';
import { join, leave } from './foundry';
import { openInstance } from './instance';
import { addGuide, resetScenarios, SCENARIOS } from './scenarios';
import { seedWorld, setModules } from './seed';

test('monde de recette', async ({ browser }) => {
  const { url, stop } = openInstance('csph-recette', ['dist', 'tests/e2e/modules/handbook']);
  try {
    const gm = await join(browser, url, GM);
    await setModules(gm.page, [ENCOUNTERS_ID]);
    if (!(await gm.page.evaluate(() => game.actors.size))) {
      await seedWorld(gm.page);
      await resetScenarios(gm.page);
      await addGuide(gm.page);
    }
    // Monde d'avant un nouveau scénario : on garde son état, et on met à jour journal et macro.
    const missing = await gm.page.evaluate(
      (names) => names.filter((name) => !game.actors.getName(name)),
      SCENARIOS.map((s) => s.name),
    );
    if (missing.length) {
      await addGuide(gm.page);
      console.log(
        `\nScénarios nouveaux (${missing.join(', ')}) : lancer la macro 1 du MJ pour les créer.`,
      );
    }
    expect(await gm.page.evaluate(() => game.actors.size)).toBeGreaterThan(0);
    await leave(gm);
  } catch (error) {
    stop();
    throw error;
  }
  console.log(
    `\nMonde de recette : ${url}/join\nUtilisateurs sans mot de passe : ${GM}, ${PLAYER}.\n`,
  );
});
