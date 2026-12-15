import { Image, Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { decode } from 'jpeg-js';
import { photoEdge } from '@/engine/card-photo';
import type { ScanMode } from '@/engine/recognize';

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
  const corner = count === 1 && mode === 'corner';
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
    if (!Number.isFinite(width + height) || Math.min(width, height) < (corner ? 40 : 120))
      throw new PhotoError('The image is too small. Try a closer photo.');
    // Preserve every edge, including the margins outside the preview. Limit
    // both decoded pixels and the longest edge for wide or portrait photos.
    const edge = photoEdge(width, height, count, corner);
    const context = ImageManipulator.manipulate(uri, { maxWidth: edge, maxHeight: edge });
    try {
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
            maxResolutionInMP: corner ? 1 : 3,
            maxMemoryUsageInMB: corner ? 24 : 96,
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
