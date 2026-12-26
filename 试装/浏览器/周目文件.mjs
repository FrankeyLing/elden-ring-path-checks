import {readFile} from 'node:fs/promises';

export async function downloadProgress(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#page [data-action="export"]').click(),
  ]);
  return readFile(await file.path());
}
