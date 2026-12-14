import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Page, T } from '@/components/ui';
import { engine } from '@/engine/game';
import { replay } from '@/storage/history';
import { boardOf, commit, checkpoint } from '@/storage/play';
import { disk } from '@/storage/preferences';
import { Session } from '@/screens/session';

function load(id: string) {
  try {
    const r = disk.load(id);
    if (r.retired) throw Error('Host transferred to ' + r.retired);
    return { ...replay(engine, r), since: Date.now() } as ReturnType<typeof replay>;
  } catch (e) {
    return String(e);
  }
}

export default function Table() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [game, set] = useState(() => load(id));
  const home = () => {
    if (typeof game !== 'string') checkpoint(disk, game);
    router.dismissTo('/');
  };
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
