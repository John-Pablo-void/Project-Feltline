import { Image, Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { decode } from 'jpeg-js';
import { fitFrame, rowFrame } from '@/engine/card-row';
import { frame, type ScanMode } from '@/engine/recognize';

export class PhotoError extends Error {}
export type Capture = { uri: string; width: number; height: number };
const web = Platform.OS === 'web';

// Only discard app-created files. A photo selected in the system picker
// remains the player's property, even if recognition fails or is cancelled.
function release(uri: string) {
  try {
    if (web) {
      if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    } else if (uri.startsWith(Paths.cache.uri)) {
      const f = new File(uri);
      if (f.exists) f.delete();
    }
  } catch {
    // The camera or OS may have reclaimed its cache already.
  }
}

export async function cardPhoto(mode: ScanMode, capture?: Capture, count = 1) {
  let uri = capture?.uri;
  const row = count > 1;
  const guide = row ? rowFrame(count) : frame[mode];
  try {
    if (!uri) {
      const pick = await getDocumentAsync({
        type: ['image/jpeg', 'image/png'],
        multiple: false,
        copyToCacheDirectory: true,
        base64: false,
      });
      if (pick.canceled || !pick.assets.length) return;
      const asset = pick.assets[0];
      uri = asset.uri;
      if ((asset.size ?? 0) > 16000000) throw new PhotoError('Choose a photo under 16 MB.');
    }
    // react-native-web still uses the callback form of Image.getSize.
    const source = uri;
    const { width, height } =
      capture ??
      (await new Promise<{ width: number; height: number }>((resolve, reject) => {
        Image.getSize(source, (width, height) => resolve({ width, height }), reject);
      }));
    if (
      row &&
      !capture &&
      (width < count * 180 || height < 240 || width < height || width / height > count * 1.1)
    )
      throw new PhotoError('Choose a landscape photo with all ' + count + ' cards in one row.');
    if (Math.min(width, height) < (row || mode === 'whole' ? 180 : 45))
      throw new PhotoError('The image is too small. Try a closer photo.');
    if (!row && Math.max(width, height) > Math.min(width, height) * 3)
      throw new PhotoError('Crop the photo to one card or corner.');
    const options = capture ? undefined : { maxWidth: row ? 1800 : 1280, maxHeight: 1280 };
    const context = ImageManipulator.manipulate(uri, options);
    try {
      if (capture) {
        context.crop(fitFrame(width, height, guide));
      } else if (!row && mode === 'whole' && width > height) context.rotate(90);
      // A five-card row can be much wider than a standard camera photo.
      const target =
        row && !capture ? Math.min(guide.width, Math.floor((1050 * width) / height)) : guide.width;
      context.resize({ width: target });
      const rendered = await context.renderAsync();
      try {
        const output = await rendered.saveAsync({
          format: SaveFormat.JPEG,
          compress: 0.95,
          base64: web,
        });
        try {
          const bytes = web
            ? Uint8Array.from(atob(output.base64!), (v) => v.charCodeAt(0))
            : await new File(output.uri).bytes();
          return decode(bytes, {
            useTArray: true,
            maxResolutionInMP: row ? 2 : 1,
            maxMemoryUsageInMB: row ? 64 : 24,
          });
        } finally {
          release(output.uri);
        }
      } finally {
        rendered.release();
      }
    } finally {
      context.release();
    }
  } finally {
    if (uri) release(uri);
  }
}
