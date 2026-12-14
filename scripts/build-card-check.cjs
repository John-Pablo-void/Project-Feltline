// Bundle exactly the same classifier as the installed app. No server required.
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { buildSync } = require('esbuild');
const read = (file) => readFileSync(file, 'utf8');
const script = buildSync({
  entryPoints: ['scripts/card-check.js'],
  bundle: true,
  minify: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
}).outputFiles[0].text;
const license = read('node_modules/@zip.js/zip.js/LICENSE');
const html = read('scripts/card-check.html').replace(
  '<!-- bundle -->',
  () =>
    '<script>/*! zip.js\n' +
    license +
    '\n*/\n' +
    script.replace(/<\/script/gi, '<\\/script') +
    '</script>',
);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/card-check.html', html);
console.log('Open dist/card-check.html locally in a modern browser.');
