import { searchKey } from '@/storage/search';
import { SearchBox } from '@/components/search';
import { Backup } from '@/screens/backup';
import { useState, useCallback } from 'react';
import { View, FlatList, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { History, Play, Search, X, Pencil, Trash2, Wifi, Smartphone } from '@/components/icons';
import { T, Tag, Page, Input, Button, Overlay } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { engine } from '@/engine/game';
import { stageName } from '@/engine/schedule';
import { replay } from '@/storage/history';
import { SeatMap } from '@/components/menu-art';
import { row, grow, wrap, center, useDesign } from '@/theme';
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
          sides: s.sides,
          colors: s.seats.map((id) => s.players[id].color),
          variant: (s.rules.variant ?? 'Hold’em') + (s.rules.tournament ? ' · Tournament' : ''),
          search: searchKey(
            [
              r.name,
              s.rules.variant ?? 'Hold’em',
              s.rules.tournament ? 'tournament' : '',
              ...s.players.map((p) => p.name),
            ].join(' '),
          ),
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
          colors: [],
          variant: 'Unavailable',
          search: searchKey(id),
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
  const [query, search] = useState(''),
    [looking, look] = useState(false);
  const key = searchKey(query);
  const filtered = games.filter((g) => g.search.includes(key));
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
          {(games.length > 1 || looking) && (
            <Button
              small
              only
              icon={looking ? X : Search}
              label={looking ? 'Close search' : 'Find a game'}
              on={() => {
                search('');
                look(!looking);
              }}
            />
          )}
          <Backup
            refresh={() => {
              search('');
              refresh();
            }}
          />
          <Button label="New Game" primary on={() => router.push('/new')} />
        </>
      }
    >
      {!!error && <T color={t.danger}>{error}</T>}
      {looking && <SearchBox label="Table, player or variant" value={query} set={search} />}
      {games.length > 0 && !filtered.length && (
        <T>No matching tables. Try another player or game.</T>
      )}
      {!games.length && (
        <View style={[grow, center, { gap: 10 }]}>
          <View style={{ width: 156, height: 98 }}>
            <SeatMap colors={[]} />
          </View>
          <T title bold size="title" color={t.gold}>
            No saved tables yet
          </T>
          <T size="small" color={t.muted}>
            Start a game or import a backup to bring a table here.
          </T>
        </View>
      )}
      {filtered.length > 0 && (
        <GameList
          games={filtered}
          choose={(id, name, del, restore) => {
            restoring(!!restore);
            select(id);
            rename(name);
            deleting(del);
          }}
        />
      )}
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
  const { t } = useDesign();
  const compact = useWindowDimensions().width < 700;
  return (
    <FlatList
      data={games}
      keyboardShouldPersistTaps="handled"
      keyExtractor={(v) => v.id}
      renderItem={({ item: v }) => (
        <View
          style={[
            row,
            {
              alignItems: 'stretch',
              gap: 0,
              marginBottom: 10,
              borderWidth: 1,
              borderRadius: t.radius,
              borderColor: t.edge,
              backgroundColor: t.surface,
              overflow: 'hidden',
            },
          ]}
        >
          <View
            style={[
              center,
              {
                width: compact ? 103 : 153,
                backgroundColor: t.button,
                gap: 5,
                borderRightWidth: 1,
                borderRightColor: t.edge,
                paddingVertical: 9,
              },
            ]}
          >
            <View style={{ width: compact ? 88 : 120, height: compact ? 58 : 77 }}>
              <SeatMap sides={v.sides} colors={v.colors} />
            </View>
            <T size={compact ? 'micro' : 'small'} color={t.muted}>
              {v.edited ? new Date(v.edited).toLocaleDateString() : '—'}
            </T>
          </View>
          <View
            style={{ ...grow, paddingHorizontal: compact ? 9 : 16, paddingVertical: 9, gap: 6 }}
          >
            <View style={row}>
              <View style={{ ...grow, gap: 2 }}>
                <Tag>{v.variant}</Tag>
                <T bold size={compact ? 'lead' : 'title'}>
                  {v.name}
                </T>
              </View>
              {!v.broken && (
                <Button
                  plain
                  only
                  small
                  icon={Pencil}
                  label="Rename"
                  on={() => choose(v.id, v.name, false)}
                />
              )}
              <Button
                plain
                only
                small
                icon={Trash2}
                danger
                label="Delete"
                on={() => choose(v.id, v.name, true)}
              />
            </View>
            <T size="small" color={t.muted}>
              {v.retired ? 'Transferred to ' + v.retired : v.info}
            </T>
            {!v.broken && (
              <View style={[wrap, { marginTop: 3, gap: compact ? 3 : 8 }]}>
                {v.pending && v.retired && (
                  <Button
                    small
                    label="Recover interrupted transfer"
                    on={() => choose(v.id, v.retired!, false, true)}
                  />
                )}
                {!v.retired && v.room && (
                  <Button
                    small
                    primary
                    icon={Wifi}
                    label="Reopen room"
                    on={() => router.push({ pathname: '/room', params: { id: v.id } })}
                  />
                )}
                {!v.retired && (
                  <Button
                    small
                    icon={v.room ? Smartphone : Play}
                    style={{ padding: 0, minWidth: compact ? 93 : 122 }}
                    label={v.room ? 'One phone' : v.complete ? 'Results' : 'Resume'}
                    primary={!v.room}
                    on={() => router.push({ pathname: '/table', params: { id: v.id } })}
                  />
                )}
                <Button
                  small
                  plain
                  icon={History}
                  label="History & summaries"
                  on={() => router.push({ pathname: '/history', params: { id: v.id } })}
                />
                {!compact && (
                  <T size="small" style={{ ...grow, textAlign: 'right' }} color={t.muted}>
                    {new Date(v.edited).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </T>
                )}
              </View>
            )}
          </View>
        </View>
      )}
    />
  );
}
