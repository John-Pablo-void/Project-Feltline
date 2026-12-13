import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Page, T } from '@/components/ui';
import { engine } from '@/engine/game';
import { replay } from '@/storage/history';
import { boardOf, commit } from '@/storage/play';
import { disk } from '@/storage/preferences';
import { Session } from '@/screens/session';

function load(id: string) {
  try {
    return replay(engine, disk.load(id));
  } catch (e) {
    return String(e);
  }
}

export default function Table() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [game, set] = useState(() => load(id));
  const home = () => router.dismissTo('/');
  if (typeof game === 'string')
    return (
      <Page title="Cannot open table" back={home}>
        <T>{game}</T>
      </Page>
    );
  return (
    <Session
      board={boardOf(game)}
      home={home}
      submit={(item) => {
        const next = commit(disk, game, item);
        set(next);
      }}
    />
  );
}
