import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const website = fileURLToPath(new URL('.', import.meta.url));
const extension = join(website, '..', 'extension');
const output = join(website, 'dist');
const { version } = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));

function archiveEntries(directory) {
  return Object.fromEntries(
    readdirSync(directory, { withFileTypes: true })
      .filter(entry => !entry.name.startsWith('.') && (entry.isDirectory() || entry.isFile()))
      .map(entry => {
        const path = join(directory, entry.name);
        return [entry.name, entry.isDirectory() ? archiveEntries(path) : readFileSync(path)];
      })
  );
}

const zip = zipSync({ extension: archiveEntries(extension) });
const landing = readFileSync(join(website, 'public', 'index.html'), 'utf8');

rmSync(output, { recursive: true, force: true });
cpSync(join(website, 'public'), output, { recursive: true });
mkdirSync(join(output, 'assets'), { recursive: true });
copyFileSync(join(extension, 'assets', 'design-tokens.css'), join(output, 'assets', 'design-tokens.css'));
copyFileSync(join(extension, 'assets', 'icons', 'blue-32.svg'), join(output, 'assets', 'autoclicker.svg'));
writeFileSync(join(output, 'index.html'), landing.replace('{{version}}', version));
writeFileSync(join(output, 'autoclicker-beta.zip'), zip);
