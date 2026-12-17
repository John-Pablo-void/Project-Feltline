import { useState, useRef, useEffect } from 'react';
import { View, ScrollView, useWindowDimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { rowFrame } from '@/engine/card-row';
import { readPhoto, type Reading } from '@/engine/card-photo';
import { frame, readLooseCorner, type ScanMode } from '@/engine/recognize';
import { Button, Overlay, T, Tag } from '@/components/ui';
import { center, row, grow, useDesign } from '@/theme';
import { parseCode } from '@/room/protocol';
import { cardPhoto, PhotoError } from './card-photo';

function Example({ mode, h, index = 0 }: { mode: ScanMode; h: number; index?: number }) {
  const { t } = useDesign();
  const whole = mode === 'whole';
  const size = whole ? Math.max(10, h * 0.115) : h * 0.33;
  const symbol = '♠♥♣♦♠'[index];
  const ink = index % 2 ? '#ad2839' : '#192a31';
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
          {symbol}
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
              {'AK837'[index]}
            </T>
            <T color={ink} style={{ fontSize: size * 0.9, lineHeight: Math.ceil(size * 1.04) }}>
              {symbol}
            </T>
          </View>
        ),
      )}
    </View>
  );
}

export function Scanner({
  qr,
  missed,
  mode = 'corner',
  changeMode,
  batch,
  close,
  select,
}: {
  qr?: 'P' | 'W';
  missed?: () => void;
  mode?: ScanMode;
  changeMode?: (mode: ScanMode) => void;
  batch?: {
    count: number;
    options: number[];
    board: boolean;
    set: (n: number) => void;
    review: (reading: Reading) => void;
  };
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
  const count = batch?.count ?? 1;
  const many = count > 1;
  const box = many ? rowFrame(count) : frame[mode];
  const w = qr ? h : Math.min(width * 0.48, 430, h * 1.35);
  const cameraHeight = qr ? h : Math.min(h, w * 0.75);
  const frameH = Math.min(h - 8, (w - 16) / box.aspect) * box.scale;
  const frameW = frameH * box.aspect;
  const whole = mode === 'whole';
  const compact = width < 720;
  const showGuide = !camera && many && h - frameH >= 100;
  const title = qr
    ? 'Scan invite'
    : many
      ? (missed
          ? 'Test scan'
          : batch?.board
            ? ['', '', '', 'Flop', 'Turn', 'River'][count]
            : 'Your hand') +
        ' · ' +
        count +
        ' cards'
      : 'Card reader · Beta';
  const guide = many
    ? count === 2
      ? 'Fan your cards or lay them apart. Show a rank and suit on each card.'
      : 'Show all ' + count + ' cards. Any rotation is fine. Leave a small gap on a darker surface.'
    : whole
      ? 'Show one whole card at any rotation. Both opposite corners help verify the result.'
      : 'Move close enough to show just one rank and its suit. Any rotation works.';
  async function read(fromCamera: boolean) {
    if (busy) return;
    wait(true);
    fail('');
    try {
      const photo = fromCamera
        ? await cam.current?.takePictureAsync({ quality: 0.93, shutterSound: false })
        : undefined;
      if (fromCamera && !photo) throw Error();
      const image = await cardPhoto(mode, photo, count);
      if (!image || !active.current) return;
      try {
        if (batch && (many || whole)) batch.review(readPhoto(image, count));
        else select(readLooseCorner(image));
      } catch (e) {
        missed?.();
        fail(e instanceof Error ? e.message : 'Try a clearer photo.');
      }
    } catch (e) {
      if (active.current)
        fail(
          e instanceof PhotoError
            ? e.message
            : fromCamera
              ? 'Camera unavailable. Try again or choose a photo.'
              : 'Choose a clear JPEG or PNG under 16 MB.',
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
    <Overlay style={{ padding: 10, maxWidth: batch?.options.length ? 840 : 680 }}>
      <View style={[row, { gap: 12 }]}>
        {(camera || !qr) && (
          <View
            style={{
              width: w,
              height: h,
              ...center,
              backgroundColor: t.felt,
              overflow: 'hidden',
              borderRadius: t.radius,
            }}
          >
            {showGuide && (
              <>
                <View style={{ position: 'absolute', top: 12 }}>
                  <Tag>{title}</Tag>
                </View>
                <View style={{ position: 'absolute', bottom: 8, left: 7, right: 7 }}>
                  <T size="small" style={{ textAlign: 'center' }}>
                    {guide}
                  </T>
                </View>
              </>
            )}
            {camera ? (
              <View style={{ width: w, height: cameraHeight, overflow: 'hidden' }}>
                <CameraView
                  ref={cam}
                  facing="back"
                  ratio={qr ? undefined : '4:3'}
                  style={grow}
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
              </View>
            ) : null}
            {!qr && !camera && (
              <View
                pointerEvents="none"
                style={[
                  row,
                  { position: 'absolute', height: frameH, width: frameW, gap: many ? 3 : 0 },
                ]}
              >
                {Array.from({ length: count }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      grow,
                      center,
                      {
                        height: '100%',
                        transform: [
                          { translateX: count === 2 ? (0.5 - i) * frameW * 0.28 : 0 },
                          {
                            rotate:
                              (count === 2
                                ? (i - 0.5) * 22
                                : many
                                  ? (i - (count - 1) / 2) * 3
                                  : whole
                                    ? -9
                                    : 0) + 'deg',
                          },
                        ],
                      },
                    ]}
                  >
                    <Example
                      mode={many ? 'whole' : mode}
                      h={frameH * (many ? 0.84 : 0.89)}
                      index={i}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        <View style={{ ...grow, maxHeight: h, gap: 5 }}>
          <ScrollView
            contentContainerStyle={{ gap: h < 260 ? 4 : 7 }}
            keyboardShouldPersistTaps="handled"
          >
            {!showGuide && <Tag>{title}</Tag>}
            {!qr && (
              <View style={[row, { gap: 6 }]}>
                {(['corner', 'whole'] as const).map((key) => (
                  <Button
                    small
                    key={key}
                    style={{ ...grow, paddingHorizontal: 2 }}
                    accessibilityLabel={key === 'corner' ? 'Corner' : 'Whole card'}
                    label={
                      key === 'corner'
                        ? 'Corner'
                        : compact && batch?.options.length
                          ? 'Whole'
                          : 'Whole card'
                    }
                    primary={!many && mode === key}
                    disabled={busy}
                    on={() => {
                      fail('');
                      batch?.set(1);
                      changeMode?.(key);
                    }}
                  />
                ))}
                {!!batch?.options.length && (
                  <Button
                    small
                    primary={many}
                    disabled={busy}
                    style={{ ...grow, paddingHorizontal: 2 }}
                    label={batch.options.length === 1 ? batch.options[0] + ' cards' : 'Group'}
                    on={() => {
                      fail('');
                      batch.set(batch.options[0]);
                    }}
                  />
                )}
              </View>
            )}
            {many && batch && batch.options.length > 1 && (
              <View style={[row, { gap: 5 }]}>
                {batch.options.map((n) => (
                  <Button
                    key={n}
                    small
                    primary={count === n}
                    disabled={busy}
                    label={
                      batch.board ? ['Flop · 3', 'Turn · 4', 'River · 5'][n - 3] : n + ' cards'
                    }
                    style={{ ...grow, paddingHorizontal: 2 }}
                    on={() => {
                      fail('');
                      batch.set(n);
                    }}
                  />
                ))}
              </View>
            )}
            {!showGuide && (
              <T size="small">{qr ? 'Point at the QR code on the host’s screen.' : guide}</T>
            )}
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
                  label={busy ? 'Analysing…' : 'Take photo'}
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
                label={busy && !camera ? 'Analysing…' : 'Choose photo'}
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
