import { useState, useRef, useEffect } from 'react';
import { View, ScrollView, useWindowDimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { frame, recognize, type ScanMode } from '@/engine/recognize';
import { Button, Overlay, T, Tag } from '@/components/ui';
import { center, row, grow, useDesign } from '@/theme';
import { parseCode } from '@/room/protocol';
import { cardPhoto, PhotoError } from './card-photo';

function Example({ mode, h }: { mode: ScanMode; h: number }) {
  const { t } = useDesign();
  const whole = mode === 'whole';
  const size = whole ? h * 0.115 : h * 0.33;
  const ink = '#192a31';
  return (
    <View
      style={[
        center,
        {
          width: h * 0.7,
          height: h,
          backgroundColor: '#fff9e9',
          borderRadius: 10,
          borderWidth: 1,
          borderColor: t.edge,
        },
      ]}
      aria-hidden
    >
      {whole && (
        <T color={ink} size={h * 0.24}>
          ♠
        </T>
      )}
      {[false, true].map((flip) =>
        flip && !whole ? null : (
          <View
            key={String(flip)}
            style={[
              center,
              whole
                ? {
                    position: 'absolute',
                    ...(flip ? { right: 7, bottom: 6 } : { left: 7, top: 6 }),
                    transform: [{ rotate: flip ? '180deg' : '0deg' }],
                  }
                : {},
            ]}
          >
            <T bold color={ink} style={{ fontSize: size, lineHeight: Math.ceil(size * 1.25) }}>
              A
            </T>
            <T color={ink} style={{ fontSize: size * 0.9, lineHeight: Math.ceil(size * 1.04) }}>
              ♠
            </T>
          </View>
        ),
      )}
    </View>
  );
}

export function Scanner({
  qr,
  mode = 'corner',
  changeMode,
  close,
  select,
}: {
  qr?: 'P' | 'W';
  mode?: ScanMode;
  changeMode?: (mode: ScanMode) => void;
  close: () => void;
  select: (value: string) => void;
}) {
  const { t } = useDesign(),
    { height, width } = useWindowDimensions();
  const cam = useRef<CameraView>(null),
    [permission, ask] = useCameraPermissions();
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [ready, enable] = useState(false);
  const [live, setLive] = useState(!!qr);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const camera = live && permission?.granted;
  const h = Math.max(100, Math.min(295, height - 66, width * 0.41));
  const box = frame[mode];
  const whole = mode === 'whole';
  const guide = whole
    ? 'Fit a single card in the frame. Both opposite corners must match.'
    : 'Fill the frame with one upright corner. Include the rank and suit.';
  async function read(fromCamera: boolean) {
    if (busy) return;
    wait(true);
    fail('');
    try {
      const photo = fromCamera
        ? await cam.current?.takePictureAsync({ quality: 0.93, shutterSound: false })
        : undefined;
      if (fromCamera && !photo) throw Error();
      const image = await cardPhoto(mode, photo);
      if (!image || !active.current) return;
      try {
        select(recognize(image, mode));
      } catch (e) {
        fail(e instanceof Error ? e.message : 'Try a clearer photo.');
      }
    } catch (e) {
      if (active.current)
        fail(
          e instanceof PhotoError
            ? e.message
            : fromCamera
              ? 'Camera unavailable. Try again or choose a photo.'
              : 'Choose a clear JPEG or PNG of one card or corner, under 16 MB.',
        );
    } finally {
      if (active.current) wait(false);
    }
  }
  async function start() {
    fail('');
    try {
      if (permission?.granted || (await ask()).granted) setLive(true);
      else fail('Camera access denied. You can still enter manually.');
    } catch {
      fail('Could not start the camera.');
    }
  }

  return (
    <Overlay style={{ padding: 10, maxWidth: 680 }}>
      <View style={[row, { gap: 12 }]}>
        {(camera || !qr) && (
          <View
            style={{
              width: h,
              height: h,
              ...center,
              backgroundColor: t.felt,
              overflow: 'hidden',
              borderRadius: t.radius,
            }}
          >
            {camera ? (
              <CameraView
                ref={cam}
                facing="back"
                style={{ width: h, height: h }}
                onCameraReady={() => enable(true)}
                onMountError={() => {
                  fail('Camera unavailable. Try again or use manual entry.');
                  enable(false);
                  setLive(false);
                }}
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
            ) : (
              <Example mode={mode} h={h * box.scale * 0.91} />
            )}
            {!qr && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  height: h * box.scale,
                  width: h * box.scale * box.aspect,
                  borderColor: '#ffd677',
                  borderWidth: 2,
                  borderRadius: 6,
                }}
              />
            )}
          </View>
        )}
        <View style={{ ...grow, maxHeight: h, gap: 5 }}>
          <ScrollView
            contentContainerStyle={{ gap: h < 260 ? 4 : 7 }}
            keyboardShouldPersistTaps="handled"
          >
            <Tag>{qr ? 'Scan invite' : 'Card reader · Beta'}</Tag>
            {!qr && (
              <View style={[row, { gap: 6 }]}>
                {(['corner', 'whole'] as const).map((key) => (
                  <Button
                    small
                    key={key}
                    style={grow}
                    label={key === 'corner' ? 'Corner' : 'Whole card'}
                    primary={mode === key}
                    disabled={busy}
                    on={() => {
                      fail('');
                      changeMode?.(key);
                    }}
                  />
                ))}
              </View>
            )}
            <T size="small">{qr ? 'Point at the QR code on the host’s screen.' : guide}</T>
            {!!error && (
              <T size="small" color={t.danger}>
                {error}
              </T>
            )}
            {camera ? (
              !qr && (
                <Button
                  small
                  primary
                  label={busy ? 'Reading…' : 'Read card'}
                  disabled={busy || !ready}
                  on={() => void read(true)}
                />
              )
            ) : permission?.canAskAgain === false ? (
              <T size="small">Enable camera access in system settings to scan live.</T>
            ) : (
              <Button
                small
                primary
                disabled={busy}
                label={qr ? 'Allow camera' : 'Use camera'}
                on={() => void start()}
              />
            )}
            {!qr && (
              <Button
                small
                label={busy && !camera ? 'Reading…' : 'Choose photo'}
                disabled={busy}
                on={() => void read(false)}
              />
            )}
          </ScrollView>
          <Button
            small
            label="Cancel"
            on={() => {
              active.current = false;
              close();
            }}
          />
        </View>
      </View>
    </Overlay>
  );
}
