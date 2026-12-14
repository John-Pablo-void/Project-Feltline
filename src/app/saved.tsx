import { Backup } from '@/screens/backup';
import { useState, useCallback } from 'react';
import { View, FlatList } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Pencil, Trash2, Wifi, Smartphone } from '@/components/icons';
import { T, Tag, Page, Panel, Input, Button, Overlay } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { engine } from '@/engine/game';
import { stageName } from '@/engine/schedule';
import { replay } from '@/storage/history';
import { row, grow, wrap, useDesign } from '@/theme';
function list() {
  return disk
    .list()
    .map((id) => {
      try {
        const r = disk.load(id),
          s = replay(engine, r).state;
        const complete = s.result && s.players.filter((v) => v.stack).length === 1;
        return {
          id,
          name: r.name,
          retired: r.retired,
          pending: r.transferPending,
          room: r.roomHost !== undefined,
          edited: r.edited,
          info:
            s.players.length +
            ' players · Hand ' +
            s.hand +
            ' · ' +
            (complete ? 'Finished' : s.result ? 'Hand complete' : stageName(s)),
          complete,
          broken: false,
        };
      } catch (e) {
        return {
          id,
          name: id,
          retired: undefined,
          pending: false,
          edited: 0,
          info: String(e),
          complete: false,
          room: false,
          broken: true,
        };
      }
    })
    .sort((a, b) => b.edited - a.edited);
}
export default function Saved() {
  const [games, set] = useState<ReturnType<typeof list>>([]);
  const [target, select] = useState(''),
    [name, rename] = useState(''),
    [recover, restoring] = useState(false),
    [trash, deleting] = useState(false),
    [error, fail] = useState('');
  const { t } = useDesign();
  const refresh = useCallback(() => {
    try {
      set(list());
    } catch (e) {
      fail(String(e));
    }
  }, []);
  useFocusEffect(refresh);
  function confirm() {
    try {
      if (recover) disk.recover(target);
      else if (trash) disk.remove(target);
      else disk.save({ ...disk.load(target), name: name.trim(), edited: Date.now() });
      select('');
      refresh();
    } catch (e) {
      fail(String(e));
      select('');
    }
  }
  return (
    <Page
      title="Saved Games"
      scroll={false}
      tools={
        <>
          <Backup refresh={refresh} />
          <Button label="New Game" primary on={() => router.push('/new')} />
        </>
      }
    >
      {!!error && <T color={t.danger}>{error}</T>}
      {!games.length && (
        <Panel>
          <T>No saved tables yet. Start a game to save your first hand here.</T>
        </Panel>
      )}
      <GameList
        games={games}
        choose={(id, name, del, restore) => {
          restoring(!!restore);
          select(id);
          rename(name);
          deleting(del);
        }}
      />
      {!!target && (
        <Overlay>
          {recover ? (
            <T>
              Check Saved Games on {name}’s phone first. Recover only if they have no copy. Two
              active hosts will create separate games that cannot be merged.
            </T>
          ) : trash ? (
            <T>Delete “{name}” and its entire history? This cannot be undone.</T>
          ) : (
            <Input label="Table name" max={32} value={name} set={rename} />
          )}
          <View style={row}>
            <Button label="Cancel" on={() => select('')} />
            <Button
              label={
                recover ? 'No copy received · Recover' : trash ? 'Delete forever' : 'Save name'
              }
              on={confirm}
              danger={trash || recover}
              disabled={!trash && !name.trim()}
            />
          </View>
        </Overlay>
      )}
    </Page>
  );
}
function GameList({
  games,
  choose,
}: {
  games: ReturnType<typeof list>;
  choose: (id: string, n: string, d: boolean, restore?: boolean) => void;
}) {
  return (
    <FlatList
      data={games}
      renderItem={({ item: v }) => (
        <Panel style={{ marginBottom: 10 }}>
          <View style={row}>
            <T bold size="lead" style={grow}>
              {v.name}
            </T>
            {!v.broken && (
              <Button
                only
                small
                icon={Pencil}
                label="Rename"
                on={() => choose(v.id, v.name, false)}
              />
            )}
            <Button
              only
              small
              icon={Trash2}
              danger
              label="Delete"
              on={() => choose(v.id, v.name, true)}
            />
          </View>
          <Tag>{v.retired ? 'Transferred to ' + v.retired : v.info}</Tag>
          {!v.broken && (
            <View style={wrap}>
              {v.pending && v.retired && (
                <Button
                  label="Recover interrupted transfer"
                  on={() => choose(v.id, v.retired!, false, true)}
                />
              )}
              {!v.retired && v.room && (
                <Button
                  icon={Wifi}
                  label="Reopen room"
                  on={() => router.push({ pathname: '/room', params: { id: v.id } })}
                />
              )}
              {!v.retired && (
                <Button
                  icon={v.room ? Smartphone : undefined}
                  label={v.room ? 'One phone' : v.complete ? 'Results' : 'Resume'}
                  primary
                  on={() => router.push({ pathname: '/table', params: { id: v.id } })}
                />
              )}
              <Button
                label="History & summaries"
                on={() => router.push({ pathname: '/history', params: { id: v.id } })}
              />
              <T size="small">{new Date(v.edited).toLocaleString()}</T>
            </View>
          )}
        </Panel>
      )}
    />
  );
}
