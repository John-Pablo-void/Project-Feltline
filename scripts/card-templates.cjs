// Rebuild the offline corner classifier's binary occupancy templates using system fonts.
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const p = await browser.newPage();
  const templates = await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 200;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const samples = {};
    for (const c of '23456789TJQKAcdhs') {
      const text = { c: '♣', d: '♦', h: '♥', s: '♠', T: '10' }[c] || c;
      const patterns = new Set();
      for (const font of ['DejaVu Sans', 'Liberation Serif', 'Liberation Sans', 'DejaVu Serif'])
        for (const weight of ['400', '700']) {
          ctx.clearRect(0, 0, 200, 200);
          ctx.fillStyle = 'black';
          ctx.font = weight + ' 115px "' + font + '"';
          ctx.fillText(text, 6, 130);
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
      samples[c] = Array.from(patterns);
    }
    return samples;
  });
  writeFileSync('src/engine/templates.json', JSON.stringify(templates) + '\n');
  await browser.close();
})();
