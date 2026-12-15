import type { Page } from 'playwright';
import { createRequire } from 'node:module';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { decode } from 'jpeg-js';

const printed: Record<string, ComponentType<{ width: number; height: number }>> = createRequire(
  __filename,
)('@letele/playing-cards/dist/index.esm.js');

// Render at photo resolution, including court art, borders and occlusion.
// Ground truth is measured BEFORE the next card is laid on top.
export async function fanPhoto(
  page: Page,
  cards: string[],
  degrees: number,
  spread: number,
  style: 'printed' | 'sans' | 'mono' | 'serif',
  size = 650,
  offset = 88,
  background = '#135043',
  quality = 0.89,
) {
  const sources =
    style !== 'printed'
      ? []
      : cards.map(([r, s]) =>
          renderToStaticMarkup(
            createElement(printed[s.toUpperCase() + (r === 'T' ? '10' : r.toLowerCase())], {
              width: 310,
              height: 440,
            }),
          ),
        );
  const { jpeg, labels } = await page.evaluate(
    async ({ sources, cards, degrees, spread, style, size, offset, background, quality }) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d')!;
      c.fillStyle = background;
      c.fillRect(0, 0, size, size);
      c.translate(size / 2, size / 2);
      c.scale(size / 700, size / 700);
      c.rotate((degrees * Math.PI) / 180);
      const labels = [];
      for (const [i, id] of cards.entries()) {
        const [rank, suit] = id;
        c.save();
        const f = i - (cards.length - 1) / 2;
        c.translate(f * offset, f * 17);
        c.rotate((f * spread * Math.PI) / 180);
        if (sources.length) {
          const img = new Image();
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sources[i]);
          await img.decode();
          c.drawImage(img, -155, -220, 310, 440);
        } else {
          c.fillStyle = '#fffcf5';
          c.beginPath();
          c.roundRect(-155, -220, 310, 440, 14);
          c.fill();
          c.strokeStyle = '#302c28';
          c.lineWidth = 2;
          c.stroke();
          if (style === 'mono') c.strokeRect(-83, -164, 166, 328);
          c.fillStyle = style !== 'mono' && 'hd'.includes(suit) ? '#b81727' : '#14151c';
          c.font = '142px "Liberation Serif"';
          c.textAlign = 'center';
          c.fillText('♣♦♥♠'['cdhs'.indexOf(suit)], 0, 43);
        }
        for (let j = 0; j < 2; j++) {
          const font = style === 'serif' ? 'Liberation Serif' : 'Liberation Sans';
          if (!sources.length) {
            c.font = (style === 'mono' ? '' : 'bold ') + '49px "' + font + '"';
            c.fillText(rank === 'T' ? '10' : rank, -122, -174, 50);
            c.font = '43px "' + font + '"';
            c.fillText('♣♦♥♠'['cdhs'.indexOf(suit)], -122, -134);
          }
          const { x, y } = c.getTransform().transformPoint({ x: -124, y: -188 });
          labels.push({ card: id, x, y });
          c.rotate(Math.PI);
        }
        c.restore();
      }
      return { jpeg: canvas.toDataURL('image/jpeg', quality).split(',')[1], labels };
    },
    { sources, cards, degrees, spread, style, size, offset, background, quality },
  );
  return { image: decode(Buffer.from(jpeg, 'base64'), { useTArray: true }), labels, jpeg };
}
