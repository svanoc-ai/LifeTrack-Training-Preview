import {expect, test} from '@playwright/test';

test('un programme conserve ses créneaux sur deux semaines et lors d’un report', async ({page}) => {
  await page.goto('/');
  const openPlanning = () => page.locator('.bottom-nav').getByRole('button', {name: 'Prog', exact: true}).click();
  await openPlanning();
  const templates = page.locator('.panel').filter({has: page.getByRole('heading', {name: 'Séances types', exact: true})});
  await templates.getByRole('button', {name: /Créer/}).click();
  await templates.getByLabel('Nom', {exact: true}).fill('Renforcement test');
  await templates.getByRole('button', {name: 'Enregistrer la séance'}).click();

  const wizard = page.locator('.lt-wizard');
  const next = () => wizard.getByRole('button', {name: 'Suivant'}).click();
  await wizard.getByRole('button', {name: 'Créer un programme'}).click();
  await wizard.getByLabel('Nom du programme').fill('Programme de deux semaines');
  await next();
  await wizard.getByLabel('Début', {exact: true}).fill('2027-01-04');
  for (let week = 8; week > 2; week--) {
    await wizard.getByRole('button', {name: 'Retirer une semaine'}).click();
  }
  await next();
  await next();
  await next();
  for (const [day, start, duration] of [['Mar', '06:30', '60'], ['Jeu', '07:00', '45']]) {
    await wizard.getByRole('button', {name: day, exact: true}).click();
    await wizard.getByLabel(`Séance type (${day})`, {exact: true}).selectOption({label: 'Renforcement test'});
    await wizard.getByLabel(`Heure de début (${day})`).fill(start);
    await wizard.getByLabel(`Durée en minutes (${day})`).fill(duration);
  }
  await next();
  await wizard.getByRole('radio', {name: 'Activer et planifier les séances'}).check();
  await wizard.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  await expect(wizard.getByRole('button', {name: 'Créer un programme'})).toBeVisible();

  const readPlans = () => page.evaluate(() => new Promise<Array<{
    id: string;
    date: string;
    slot: {startTime: string; durationMinutes: number};
  }>>((resolve, reject) => {
    const open = indexedDB.open('lifetrack-training');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('plannedWorkouts');
      const read = tx.objectStore('plannedWorkouts').getAll();
      tx.oncomplete = () => {
        db.close();
        resolve(read.result.sort((a, b) => a.date.localeCompare(b.date)));
      };
      tx.onerror = () => reject(tx.error);
    };
  }));
  const initial = await readPlans();
  expect(initial.map(({date, slot}) => [date, slot.startTime, slot.durationMinutes])).toEqual([
    ['2027-01-05', '06:30', 60],
    ['2027-01-07', '07:00', 45],
    ['2027-01-12', '06:30', 60],
    ['2027-01-14', '07:00', 45],
  ]);
  await page.reload();
  await openPlanning();
  expect(await readPlans()).toEqual(initial);

  await page.getByRole('button', {name: 'Choisir une date'}).click();
  await page.getByLabel('Aller à une date').fill('2027-01-07');
  await expect(page.getByText('07:00 · 45 min', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Modifier / reporter'}).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Date de la séance').fill('2027-01-13');
  await dialog.getByLabel('Heure de début').fill('07:30');
  await dialog.getByRole('button', {name: 'Enregistrer'}).click();
  await expect(page.getByText('07:30 · 45 min', {exact: true})).toBeVisible();
  const finalPlans = await readPlans();
  expect(finalPlans.find(plan => plan.id === initial[1].id)).toMatchObject({
    date: '2027-01-13', slot: {startTime: '07:30', durationMinutes: 45},
  });
  expect(finalPlans.filter(plan => plan.id !== initial[1].id)).toEqual(initial.filter((_, index) => index !== 1));
});
