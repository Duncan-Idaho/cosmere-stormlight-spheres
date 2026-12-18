// `npm run recette` : ouvre le monde de recette et le laisse en marche. Rouvert, il garde l'état laissé par l'humain.
import { expect, test } from '@playwright/test';
import { ENCOUNTERS_ID, GM, PLAYER } from './content';
import { join, leave } from './foundry';
import { openInstance } from './instance';
import { addGuide, resetScenarios } from './scenarios';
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
