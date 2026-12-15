import { chromium } from 'playwright';
import { deck } from '../src/engine/cards';
import { readPhoto } from '../src/engine/card-photo';
import { fanPhoto } from './fan-deck';

// Fixed regression sweep. The renders use different pairings and poses from
// training, but the same source decks. Report misses separately from mistakes.
async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const page = await browser.newPage();
    const ids = deck();
    for (const style of ['printed', 'sans', 'serif', 'mono'] as const) {
      let correct = 0,
        wrong = 0,
        retry = 0;
      for (let n = 0; n < ids.length; n++) {
        const expected = [ids[n], ids[(n + 14) % 52]];
        const { image } = await fanPhoto(
          page,
          expected,
          (n * 59 + 22) % 360,
          14 + ((n * 11) % 23),
          style,
          510 + ((n * 53) % 312),
          72 + ((n * 17) % 47),
          '#797471',
          0.84,
        );
        try {
          const { cards } = readPhoto(image, 2);
          if (cards.some((c) => c && !expected.includes(c))) {
            console.log({ expected, cards });
            wrong++;
          } else if (cards.every(Boolean)) correct++;
          else retry++;
        } catch (error) {
          if (
            !(error instanceof Error) ||
            !/Fan the cards|look identical|read the corners|More than two/.test(error.message)
          )
            throw error;
          retry++;
        }
      }
      console.log({ style, correct, wrong, retry });
      if (wrong || correct < 44) process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}
void check();
