// Rebuild the offline corner classifier's binary occupancy templates using system fonts.
// The extra condensed rank shapes come from Letele Motebang's CC0 deck.
// Only the 14 × 18 masks ship with the application.
const { renderToStaticMarkup } = require('react-dom/server');
const { createElement } = require('react');
const deck = require('@letele/playing-cards/dist/index.esm.js');
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const p = await browser.newPage();
  const printed = {};
  for (const key of '23456789TJQKA') {
    const svg = renderToStaticMarkup(
      createElement(deck['S' + (key === 'T' ? '10' : key.toLowerCase())]),
    );
    printed[key] = svg.match(
      /<symbol [^>]+viewBox="-500 -500 1000 1000"[^>]*><path d="([^"]+)"/,
    )[1];
  }
  const templates = await p.evaluate((printed) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 200;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const samples = {};
    for (const c of '23456789TJQKAcdhs') {
      const text = { c: '♣', d: '♦', h: '♥', s: '♠', T: '10' }[c] || c;
      const patterns = new Set();
      function record() {
        const data = ctx.getImageData(0, 0, 200, 200).data;
        let left = 200,
          right = 0,
          top = 200,
          bottom = 0;
        for (let i = 0; i < 40000; i++)
          if (data[i * 4 + 3] > 127) {
            const x = i % 200,
              y = Math.floor(i / 200);
            left = Math.min(x, left);
            right = Math.max(x, right);
            top = Math.min(y, top);
            bottom = Math.max(y, bottom);
          }
        let out = '';
        for (let y = 0; y < 18; y++)
          for (let x = 0; x < 14; x++) {
            const i = left + Math.floor(((x + 0.5) * (right - left + 1)) / 14),
              j = top + Math.floor(((y + 0.5) * (bottom - top + 1)) / 18);
            out += data[(j * 200 + i) * 4 + 3] > 127 ? '1' : '0';
          }
        patterns.add(out);
      }
      for (const font of ['DejaVu Sans', 'Liberation Serif', 'Liberation Sans', 'DejaVu Serif'])
        for (const weight of ['400', '700']) {
          ctx.clearRect(0, 0, 200, 200);
          ctx.fillStyle = 'black';
          ctx.font = weight + ' 115px "' + font + '"';
          ctx.fillText(text, 6, 130);
          record();
        }
      if (printed[c]) {
        ctx.save();
        ctx.translate(100, 100);
        ctx.scale(0.18, 0.18);
        ctx.lineCap = 'square';
        ctx.miterLimit = 1.5;
        for (const thickness of [80, 110]) {
          ctx.clearRect(-550, -550, 1100, 1100);
          ctx.lineWidth = thickness;
          ctx.stroke(new Path2D(printed[c]));
          record();
        }
        ctx.restore();
      }
      samples[c] = Array.from(patterns);
    }
    return samples;
  }, printed);
  writeFileSync('src/engine/templates.json', JSON.stringify(templates) + '\n');
  await browser.close();
})();
