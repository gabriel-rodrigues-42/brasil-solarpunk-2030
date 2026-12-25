import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve(import.meta.dirname, '../dist');
function read(name) {
  return readFileSync(resolve(dir, name));
}
let html = read('index.html').toString();
const assets = readdirSync(resolve(dir, 'assets'));
const script = assets.filter((name) => name.endsWith('.js'));
const sheets = assets.filter((name) => name.endsWith('.css'));
if (script.length !== 1 || sheets.length !== 1)
  throw Error('Offline edition requires one JavaScript bundle and one stylesheet');
const css = read('assets/' + sheets[0])
  .toString()
  .replace(
    /url\(\.?\/?([\w.-]+\.(woff2?))\)/g,
    (_, name, format) => 'url(data:font/' + format + ';base64,' + read('assets/' + name).toString('base64') + ')',
  );
const js = read('assets/' + script[0])
  .toString()
  .replace(/<\/script/gi, '<\\/script');
const iconDataUri = 'data:image/png;base64,' + read('icon-192.png').toString('base64');
html = html.replace(/href="\.\/icon-192\.png"/g, () => 'href="' + iconDataUri + '"');
html = html.replace(/src="\.\/icon-192\.png"/g, () => 'src="' + iconDataUri + '"');
html = html.replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>');
html = html.replace(/<script type="module"[^>]*><\/script>/, () => '<script type="module">' + js + '</script>');
const audio = readdirSync(resolve(dir, 'voice')).filter(
  (n) => /^[1-6]-(intro|verdict)\.mp3$/.test(n) || /^bark-[a-z-]+\.mp3$/.test(n),
);
if (audio.filter((n) => /^[1-6]-/.test(n)).length !== 12) throw Error('Expected two voice clips per chapter');
const clips = audio
  .map(
    (n) =>
      '<script type="text/plain" id="' +
      n +
      '">data:audio/mpeg;base64,' +
      read('voice/' + n).toString('base64') +
      '</script>',
  )
  .join('');
html = html.replace('</body>', () => clips + '</body>');
writeFileSync(resolve(dir, 'Alex-e-as-Meias-Verdades.html'), html);
