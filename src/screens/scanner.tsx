import { useState, useRef } from 'react';
import { View, Platform, useWindowDimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { decode } from 'jpeg-js';
import { recognize } from '@/engine/recognize';
import { Button, Overlay, T, Tag } from '@/components/ui';
import { center, row, grow, useDesign } from '@/theme';
import { parseCode } from '@/room/protocol';

export function Scanner({
  qr,
  close,
  select,
}: {
  qr?: 'P' | 'W';
  close: () => void;
  select: (value: string) => void;
}) {
  const { t } = useDesign(),
    { height } = useWindowDimensions();
  const cam = useRef<CameraView>(null),
    [permission, ask] = useCameraPermissions();
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [ready, enable] = useState(false);
  const h = Math.min(260, height - 82);
  async function snap() {
    if (!cam.current || busy) return;
    wait(true);
    fail('');
    const cleanup: File[] = [];
    try {
      const photo = await cam.current.takePictureAsync({ quality: 0.93, shutterSound: false });
      if (!photo) throw Error('Camera unavailable.');
      cleanup.push(new File(photo.uri));
      const height = Math.round(Math.min(photo.height, photo.width) * 0.7),
        width = Math.round(height * 0.66);
      const context = ImageManipulator.manipulate(photo.uri);
      context
        .crop({
          originX: Math.floor((photo.width - width) / 2),
          originY: Math.floor((photo.height - height) / 2),
          width,
          height,
        })
        .resize({ width: 200 });
      const rendered = await context.renderAsync();
      const output = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
      const file = new File(output.uri);
      cleanup.push(file);
      const img = decode(await file.bytes(), {
        useTArray: true,
        maxResolutionInMP: 1,
        maxMemoryUsageInMB: 24,
      });
      select(recognize(img));
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not read the card.');
    } finally {
      for (const f of cleanup)
        try {
          if (f.exists) f.delete();
        } catch {}
      wait(false);
    }
  }
  return (
    <Overlay style={{ padding: 10 }}>
      <View style={row}>
        {permission?.granted && (
          <View
            style={{ width: h, height: h, ...center, overflow: 'hidden', borderRadius: t.radius }}
          >
            <CameraView
              ref={cam}
              facing="back"
              style={{ width: h, height: h }}
              onCameraReady={() => enable(true)}
              onMountError={(e) => fail(e.message)}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={
                qr
                  ? ({ data }) => {
                      try {
                        if (!data.startsWith('FL' + qr)) throw Error();
                        select(parseCode(data.slice(3)).code);
                      } catch {
                        fail('Use the matching FELTLINE invite code.');
                      }
                    }
                  : undefined
              }
            />
            {!qr && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  height: h * 0.7,
                  width: h * 0.462,
                  borderColor: '#ffd677',
                  borderWidth: 2,
                  borderRadius: 6,
                }}
              />
            )}
          </View>
        )}
        <View style={{ ...grow, gap: 8 }}>
          <Tag>{qr ? 'Scan invite' : 'Card reader · Beta'}</Tag>
          <T size="small">
            {qr
              ? 'Point at the QR code on the host’s screen.'
              : 'Fill the frame with one upright corner. Include only the rank above its suit.'}
          </T>
          {!!error && (
            <T size="small" color={t.danger}>
              {error}
            </T>
          )}
          {permission?.granted ? (
            !qr &&
            Platform.OS !== 'web' && (
              <Button
                small
                primary
                label={busy ? 'Reading…' : 'Read card'}
                disabled={busy || !ready}
                on={snap}
              />
            )
          ) : permission?.canAskAgain === false ? (
            <T size="small">Enable camera access in system settings or use manual entry.</T>
          ) : (
            <Button primary small label="Allow camera" on={() => void ask()} />
          )}
          <Button small label="Cancel" on={close} />
        </View>
      </View>
    </Overlay>
  );
}
