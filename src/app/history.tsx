import { Backup } from '@/screens/backup';
import { useMemo, useState } from 'react';
import { Share, FlatList, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Share2, ChartColumn } from '@/components/icons';
import { Page, T, Panel, Button, Tag } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { journal } from '@/storage/journal';
import { useDesign } from '@/theme';
export default function History() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useDesign();
  const [error, fail] = useState('');
  const log = useMemo(() => {
    try {
      return journal(disk.load(id));
    } catch (e) {
      return String(e);
    }
  }, [id]);
  async function send() {
    if (typeof log === 'string') return;
    try {
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([log.text], { type: 'text/plain' }));
        a.download = 'feltline-' + id + '.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else await Share.share({ message: log.text });
    } catch (e) {
      fail(String(e));
    }
  }
  if (typeof log === 'string')
    return (
      <Page title="History">
        <T>{log}</T>
      </Page>
    );
  return (
    <Page
      title="Game history"
      scroll={false}
      tools={
        <>
          <Backup id={id} />
          <Button
            small
            label="Awards"
            on={() => router.push({ pathname: '/awards', params: { id } })}
          />
          <Button
            small
            icon={ChartColumn}
            label="Statistics"
            on={() => router.push({ pathname: '/statistics', params: { id } })}
          />
          <Button small icon={Share2} label="Export" on={send} />
        </>
      }
    >
      {!!error && <T>{error}</T>}
      <FlatList
        data={log.rows}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => (
          <Panel style={{ marginBottom: 8 }}>
            <Tag>{item.title}</Tag>
            <T bold>{item.text}</T>
            {!!item.result && (
              <>
                <T color={t.muted}>{item.result}</T>
                <Button
                  label={'Replay hand ' + item.hand}
                  on={() =>
                    router.push({ pathname: '/replay', params: { id, hand: String(item.hand) } })
                  }
                />
              </>
            )}
          </Panel>
        )}
      />
    </Page>
  );
}
