import { Image, Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { decode } from 'jpeg-js';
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

export async function cardPhoto(mode: ScanMode, capture?: Capture) {
  let uri = capture?.uri;
  const guide = frame[mode];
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
    if (Math.min(width, height) < (mode === 'whole' ? 180 : 45))
      throw new PhotoError('The image is too small. Try a closer photo.');
    if (Math.max(width, height) > Math.min(width, height) * 3)
      throw new PhotoError('Crop the photo to one card or corner.');
    const options = capture ? undefined : { maxWidth: 1280, maxHeight: 1280 };
    const context = ImageManipulator.manipulate(uri, options);
    try {
      if (capture) {
        const h = Math.round(Math.min(width, height) * guide.scale),
          w = Math.round(h * guide.aspect);
        context.crop({
          originX: Math.floor((width - w) / 2),
          originY: Math.floor((height - h) / 2),
          width: w,
          height: h,
        });
      } else if (mode === 'whole' && width > height) context.rotate(90);
      context.resize({ width: guide.width });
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
          return decode(bytes, { useTArray: true, maxResolutionInMP: 1, maxMemoryUsageInMB: 24 });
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
