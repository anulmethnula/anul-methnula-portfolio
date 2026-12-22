import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root = resolve(import.meta.dirname, '..');
const htmlPath = resolve(root, 'index.html');
const html = await readFile(htmlPath, 'utf8');
const errors = [];

for (const [index, match] of [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].entries()) {
  try {
    new vm.Script(match[1], { filename: `index.html inline script ${index + 1}` });
  } catch (error) {
    errors.push(error.message);
  }
}

const references = [...html.matchAll(/(?:src|href)=["']([^"'#?]+)["']/gi)]
  .map((match) => match[1])
  .filter((value) => !value.includes('${'))
  .filter((value) => !/^(?:[a-z]+:|\/\/)/i.test(value));

for (const reference of new Set(references)) {
  try {
    await access(resolve(dirname(htmlPath), decodeURIComponent(reference)));
  } catch {
    errors.push(`Missing local file: ${reference}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Validated index.html and ${new Set(references).size} local file references.`);
}
