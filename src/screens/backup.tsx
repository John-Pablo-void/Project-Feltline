import { useState } from 'react';
import { Platform, Modal } from 'react-native';
import { Button, Overlay, T } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { readRecord } from '@/storage/backup';
import { uid } from '@/storage/profiles';
import { File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync } from 'expo-sharing';
export function Backup({ id, refresh }: { id?: string; refresh?: () => void }) {
  const [error, set] = useState('');
  async function run() {
    try {
      if (id) {
        const text = JSON.stringify(disk.load(id));
        readRecord(text);
        const name = 'feltline-' + id + '.json';
        if (Platform.OS === 'web') {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
          a.download = name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } else {
          const file = new File(Paths.cache, name);
          try {
            file.create({ overwrite: true });
            file.write(text);
            await shareAsync(file.uri, {
              mimeType: 'application/json',
              dialogTitle: 'Save game backup',
            });
          } finally {
            setTimeout(() => {
              try {
                if (file.exists) file.delete();
              } catch {}
            }, 300000);
          }
        }
      } else {
        const pick = await getDocumentAsync({
          type: '*/*',
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (pick.canceled) return;
        const item = pick.assets[0];
        if ((item.size ?? 0) > 8000000) throw Error('Choose a game under 8 MB.');
        const text =
          Platform.OS === 'web' ? await item.file!.text() : await new File(item.uri).text();
        const r = readRecord(text);
        if (r.retired)
          throw Error('This game was transferred to ' + r.retired + '. Use that host’s save.');
        disk.save({
          ...r,
          lineage: undefined,
          id: uid(),
          name: r.name.slice(0, 25) + ' · copy',
          edited: Date.now(),
        });
        refresh?.();
      }
    } catch (e) {
      set(String(e));
    }
  }
  return (
    <>
      <Button small label={id ? 'Backup' : 'Import game'} on={run} />
      {!!error && (
        <Modal transparent supportedOrientations={['landscape']} onRequestClose={() => set('')}>
          <Overlay>
            <T>{error}</T>
            <Button label="Dismiss" on={() => set('')} />
          </Overlay>
        </Modal>
      )}
    </>
  );
}
