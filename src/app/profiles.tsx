import { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { people, useSettings } from '@/storage/preferences';
import { avatars, type Profile, lifetime, uid } from '@/storage/profiles';
import { signed, percent } from '@/storage/statistics';
import { Page, Panel, Tag, Button, Input, T, Overlay } from '@/components/ui';
import { Colour } from '@/components/forms';
import { grow, row, wrap, useDesign } from '@/theme';
import { Stacks } from './statistics';
export default function Profiles() {
  const { t } = useDesign(),
    { prefs } = useSettings();
  const list = people.all(),
    [choice, choose] = useState(''),
    [draft, set] = useState<Profile>(),
    [tint, color] = useState(false),
    [error, fail] = useState('');
  const current = list.find((a) => a.id === choice) ?? list[0],
    history = current ? people.history(current.id) : [],
    p = lifetime(history);
  return (
    <Page
      title="Player profiles"
      scroll={false}
      tools={
        <Button
          primary
          small
          label="New profile"
          on={() => {
            fail('');
            set({
              id: uid(),
              avatar: avatars[list.length % avatars.length],
              color: prefs.colors[list.length % 10],
              name: '',
            });
          }}
        />
      }
    >
      {!current ? (
        <Panel>
          <Tag>Your offline collection</Tag>
          <T>
            Create a profile and pick it when taking a seat. Your results stay here, even when you
            join someone else’s room.
          </T>
        </Panel>
      ) : (
        <View style={[row, grow, { alignItems: 'stretch' }]}>
          <ScrollView style={{ flex: 0.38 }} contentContainerStyle={{ gap: 6 }}>
            {list.map((q) => (
              <Button
                key={q.id}
                primary={q === current}
                label={q.avatar + '  ' + q.name}
                on={() => choose(q.id)}
              />
            ))}
          </ScrollView>
          <ScrollView style={grow} contentContainerStyle={{ gap: 10 }}>
            <Panel>
              <View style={row}>
                <View
                  style={{
                    backgroundColor: current.color,
                    borderRadius: 28,
                    width: 46,
                    height: 46,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <T color="#101820" size={27}>
                    {current.avatar}
                  </T>
                </View>
                <View style={grow}>
                  <T size="lead" bold>
                    {current.name}
                  </T>
                  <T size="micro">{current.id}</T>
                </View>
                <Button
                  label="Edit"
                  small
                  on={() => {
                    set(current);
                    fail('');
                  }}
                />
              </View>
              <Tag>
                Lifetime · {history.length} {history.length === 1 ? 'game' : 'games'}
              </Tag>
              <T bold size="lead" color={p.net < 0 ? t.danger : t.gold}>
                {signed(p.net)} chips　{p.bb.toFixed(1)} BB
              </T>
              <T>
                {p.wins} {p.wins === 1 ? 'win' : 'wins'} / {p.hands}{' '}
                {p.hands === 1 ? 'hand' : 'hands'} · {percent(p.wins, p.hands)}　Bet {p.bet}
              </T>
              <T>
                Best {signed(p.best)} · Worst {signed(p.worst)} · Streak {p.streak} · Titles{' '}
                {p.champions}
              </T>
              <Stacks values={p.chart.slice(-101)} compact={false} title="Games" />
              {prefs.awards && (
                <>
                  <Tag>Achievements</Tag>
                  <T>
                    {p.badges.join('　·　') ||
                      'Win an all-in or three hands in a row to earn a badge.'}
                  </T>
                </>
              )}
            </Panel>
            {history
              .slice()
              .reverse()
              .map((q) => (
                <Panel key={q.source}>
                  <Tag>
                    {q.table} · {q.tournament ? 'Tournament' : 'Table'}{' '}
                    {q.player.place ? ' · #' + q.player.place : ''}
                  </Tag>
                  <T>
                    {new Date(q.at).toLocaleDateString()} · {q.player.played}{' '}
                    {q.player.played === 1 ? 'hand' : 'hands'} · {q.player.wins}{' '}
                    {q.player.wins === 1 ? 'win' : 'wins'} · {signed(q.player.net)}
                  </T>
                </Panel>
              ))}
          </ScrollView>
        </View>
      )}
      {draft && (
        <Overlay>
          <ScrollView contentContainerStyle={{ gap: 9 }} keyboardShouldPersistTaps="handled">
            <Input
              label="Profile name"
              value={draft.name}
              set={(name) => set({ ...draft, name })}
            />
            <View style={wrap}>
              {avatars.map((a) => (
                <Button
                  key={a}
                  label={a}
                  primary={draft.avatar === a}
                  on={() => set({ ...draft, avatar: a })}
                />
              ))}
            </View>
            <Button label={'Colour  ' + draft.color} small on={() => color(true)} />
            {!!error && <T color={t.danger}>{error}</T>}
          </ScrollView>
          <View style={row}>
            <Button label="Cancel" on={() => set(undefined)} />
            <Button
              primary
              label="Save profile"
              on={() => {
                try {
                  people.put(draft);
                  choose(draft.id);
                  set(undefined);
                } catch (e) {
                  fail(String(e));
                }
              }}
            />
          </View>
        </Overlay>
      )}
      {tint && draft && (
        <Colour
          current={draft.color}
          set={(color) => set({ ...draft, color })}
          close={() => color(false)}
        />
      )}
    </Page>
  );
}
