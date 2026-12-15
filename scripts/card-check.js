import { ZipReader, BlobReader } from '@zip.js/zip.js/index-native.js';
import { photoEdge, readPhoto } from '../src/engine/card-photo';
import { readLooseCorner } from '../src/engine/recognize';

const byId = (id) => document.getElementById(id);
const mode = byId('mode'),
  files = byId('files'),
  grid = byId('grid'),
  filter = byId('filter');
const setHint = () => {
  byId('hint').textContent =
    mode.value === 'whole'
      ? 'Show one whole card against a contrasting background. Any rotation is fine.'
      : 'Crop each photo to the rank and suit in one corner.';
};
setHint();
mode.onchange = setHint;

const maxBytes = 16000000;
const photo = /\.(jpe?g|png)$/i;
const limit = 2000;
const words = 'two three four five six seven eight nine ten jack queen king ace'.split(' ');
function label(path) {
  const parts = path.replace(photo, '').toLowerCase().split(/[\\/]/);
  for (const part of parts.slice(-2).reverse()) {
    const key = part.replace(/[\s_-]/g, '').replace('of', '');
    const short = key.match(/^(10|[2-9tjqka])([cdhs])$/);
    if (short) return short[1].toUpperCase().replace('10', 'T') + short[2];
    const long = key.match(/^(.+?)(clubs?|diamonds?|hearts?|spades?)$/);
    if (long) {
      const rank =
        '23456789TJQKA'[words.indexOf(long[1])] ?? long[1].toUpperCase().replace('10', 'T');
      if (/^[2-9TJQKA]$/.test(rank)) return rank + long[2][0];
    }
  }
  return '';
}
const display = (card) => card[0].replace('T', '10') + '♣♦♥♠'['cdhs'.indexOf(card[1])];

// Never extract a path or interpret text from the archive as markup, code or a URL.
async function unpack(entry) {
  if (
    entry.encrypted ||
    entry.uncompressedSize > maxBytes ||
    entry.compressedSize > maxBytes + 65536
  )
    throw Error();
  const parts = [];
  let size = 0;
  await entry.getData(
    new WritableStream({
      write(chunk) {
        size += chunk.length;
        if (size > maxBytes || size > entry.uncompressedSize) throw Error();
        parts.push(chunk.slice());
      },
    }),
    { checkSignature: true, useWebWorkers: false },
  );
  return new Blob(parts);
}
async function* photos(selection) {
  for (const file of selection) {
    if (photo.test(file.name)) yield [file.name, () => file];
    else if (/\.zip$/i.test(file.name)) {
      if (file.size > 2 ** 30) throw Error();
      const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false });
      try {
        let count = 0;
        for await (const entry of zip.getEntriesGenerator()) {
          if (++count > 30000) throw Error();
          if (
            !entry.directory &&
            photo.test(entry.filename) &&
            !/(^|\/)(?:__MACOSX|[.])/.test(entry.filename)
          )
            yield [entry.filename, () => unpack(entry)];
        }
      } finally {
        await zip.close();
      }
    }
  }
}

async function read(blob, kind, preview) {
  if (blob.size > maxBytes) throw Error();
  const signature = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0);
  if (signature >>> 8 !== 0xffd8ff && signature !== 0x89504e47) throw Error();
  const bitmap = await createImageBitmap(blob);
  try {
    const { width: w, height: h } = bitmap;
    const whole = kind === 'whole';
    if (Math.min(w, h) < (whole ? 120 : 40)) throw Error();
    const scale = Math.min(1, photoEdge(w, h, 1, !whole) / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const c = canvas.getContext('2d');
    c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (preview) {
      const thumb = document.createElement('canvas');
      const ratio = Math.min(108 / canvas.width, 170 / canvas.height);
      thumb.width = Math.max(1, Math.round(canvas.width * ratio));
      thumb.height = Math.max(1, Math.round(canvas.height * ratio));
      thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
      preview.src = thumb.toDataURL('image/jpeg', 0.84);
    }
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
    return whole ? readPhoto(pixels, 1).cards[0] : readLooseCorner(pixels);
  } finally {
    bitmap.close();
  }
}

function show(name, expected, guess, result, preview) {
  const tile = document.createElement('article');
  tile.dataset.result = result;
  tile.classList.toggle('alert', result === 'miss' || result === 'retry');
  const title = document.createElement('strong');
  title.textContent = guess ? display(guess) : 'Rescan';
  if (expected)
    title.textContent += expected === guess ? ' · Match' : ' · Label ' + display(expected);
  const caption = document.createElement('small');
  caption.textContent = name.split(/[\\/]/).pop().slice(0, 100);
  if (preview.src) {
    preview.alt = 'Selected card';
    tile.append(preview);
  }
  tile.append(title, caption);
  grid.append(tile);
}
filter.onchange = () => {
  for (const tile of grid.children) {
    const { result } = tile.dataset;
    tile.hidden =
      filter.value === 'issues'
        ? !['miss', 'retry'].includes(result)
        : filter.value !== 'all' && result !== filter.value;
  }
};
let stopped;
byId('stop').onclick = () => {
  stopped = true;
};
files.onchange = async () => {
  const selection = Array.from(files.files);
  if (!selection.length) return;
  const kind = mode.value;
  stopped = false;
  byId('pick').hidden = mode.disabled = filter.hidden = byId('export').hidden = true;
  byId('stop').hidden = false;
  grid.replaceChildren();
  filter.value = 'all';
  const status = byId('status');
  status.textContent = 'Opening photos…';
  byId('note').textContent = '';
  const counts = { total: 0, match: 0, miss: 0, unknown: 0, retry: 0 };
  const results = [];
  const update = () => {
    for (const [k, v] of Object.entries(counts)) byId(k).value = String(v);
  };
  update();
  try {
    for await (const [name, load] of photos(selection)) {
      if (stopped || counts.total === limit) break;
      const preview = counts.total < 200 ? new Image() : undefined;
      const expected = label(name);
      let guess = '';
      try {
        guess = await read(await load(), kind, preview);
      } catch {
        /* Skip unreadable entries. */
      }
      const result = !guess
        ? 'retry'
        : !expected
          ? 'unknown'
          : expected === guess
            ? 'match'
            : 'miss';
      counts[result]++;
      counts.total++;
      results.push({ expected, guess, result });
      if (preview) show(name, expected, guess, result, preview);
      update();
      status.textContent = 'Checking photos · ' + counts.total;
      if (counts.total % 8 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    status.textContent = stopped
      ? 'Stopped'
      : counts.total === limit
        ? 'Reached the 2,000 photo limit'
        : counts.total
          ? 'Finished'
          : 'No JPEGs or PNGs found';
  } catch {
    status.textContent =
      'Could not finish. Choose a standard ZIP under 1 GB or select photos directly.';
  } finally {
    byId('stop').hidden = true;
    byId('pick').hidden = mode.disabled = false;
    files.value = '';
    if (counts.total) {
      filter.hidden = byId('export').hidden = false;
      byId('note').textContent =
        (counts.total > 200 ? 'Previewing the first 200 photos. ' : '') +
        'The report contains counts and card values only. Original names and photos are excluded. Check inferred labels before relying on matches.';
      byId('export').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify({ kind, counts, results }, null, 2)], {
            type: 'application/json',
          }),
        );
        a.download = 'feltline-card-check.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
    }
  }
};
