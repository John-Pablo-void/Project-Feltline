import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js';

test('local ZIP compares only labelled photos, renders names as text and exports no filenames', async ({
  page,
}) => {
  execFileSync(process.execPath, ['scripts/build-card-check.cjs']);
  await page.goto('/card-check.html');
  await page.context().setOffline(true);
  const requests: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 303;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fffcf6';
    c.fillRect(0, 0, 200, 303);
    c.fillStyle = '#112232';
    c.textAlign = 'center';
    c.font = 'bold 128px "Liberation Serif"';
    c.fillText('A', 100, 136);
    c.font = '105px "Liberation Serif"';
    c.fillText('♠', 100, 255);
    return canvas.toDataURL('image/jpeg', 0.91).split(',')[1];
  });
  const zip = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  for (const name of [
    'private/As.jpg',
    'Ace of Spades/camera.jpg',
    'Queen of Clubs/photo.jpg',
    'private/<b>sample.jpg',
  ]) {
    await zip.add(name, new Uint8ArrayReader(Buffer.from(jpeg, 'base64')));
  }
  for (const name of ['unreadable.jpg', 'instructions.html', '__MACOSX/._test.jpg'])
    await zip.add(name, new Uint8ArrayReader(Buffer.from('invalid')));
  const buffer = Buffer.from(await zip.close());
  await page.getByLabel('Photo framing').selectOption('corner');
  await page
    .locator('#files')
    .setInputFiles({ name: 'private.zip', mimeType: 'application/zip', buffer });
  await expect(page.locator('#status')).toHaveText('Finished');
  await expect(page.locator('#summary output')).toHaveText(['5', '2', '1', '1', '1']);
  await expect(page.locator('article b')).toHaveCount(0);
  await page.getByLabel('Filter results').selectOption('issues');
  await expect(page.locator('article:visible')).toHaveCount(2);
  const save = page.waitForEvent('download');
  await page.getByText('Save report').click();
  const report = await readFile(await (await save).path(), 'utf8');
  expect(JSON.parse(report).counts).toEqual({ total: 5, match: 2, miss: 1, unknown: 1, retry: 1 });
  expect(report).not.toMatch(/private|camera|\.jpg|data:image/);
  expect(requests).toEqual([]);
});
