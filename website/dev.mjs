import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const routes = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/privacy.html', ['privacy.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/assets/design-tokens.css', ['assets/design-tokens.css', 'text/css; charset=utf-8']],
  ['/assets/autoclicker.svg', ['assets/autoclicker.svg', 'image/svg+xml']],
  ['/autoclicker-beta.zip', ['autoclicker-beta.zip', 'application/zip']]
]);

const output = new URL('./dist/', import.meta.url);
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);

const server = createServer(async (request, response) => {
  const route = routes.get(request.url.split('?')[0]);
  if (!route) {
    response.writeHead(404).end('Not found');
    return;
  }

  const [file, contentType] = route;
  try {
    const contents = await readFile(new URL(file, output));
    response.writeHead(200, { 'Content-Type': contentType }).end(contents);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end('Could not read the build output');
  }
});

server.listen(port, host, () => {
  console.log(`AutoClicker is available at http://${host}:${server.address().port}`);
});
