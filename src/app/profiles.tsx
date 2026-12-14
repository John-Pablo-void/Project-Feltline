import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Token } from '@/components/menu-art';
import { Pencil, Plus, Trophy } from '@/components/icons';
import { View, ScrollView, useWindowDimensions } from 'react-native';
import { people, useSettings } from '@/storage/preferences';
import { avatars, type Profile, lifetime, uid } from '@/storage/profiles';
import { signed, percent } from '@/storage/statistics';
import { Page, Tag, Button, Input, T, Overlay } from '@/components/ui';
import { Colour } from '@/components/forms';
import { grow, row, wrap, useDesign, center } from '@/theme';
import { Stacks } from './statistics';
export default function Profiles() {
  const { t } = useDesign(),
    { prefs } = useSettings();
  const { height, width } = useWindowDimensions();
  const compact = height < 365 || width < 700;
  const list = people.all(),
    [choice, choose] = useState(''),
    [draft, set] = useState<Profile>(),
    [tint, color] = useState(false),
    [error, fail] = useState('');
  const current = list.find((a) => a.id === choice) ?? list[0],
    history = current ? people.history(current.id) : [],
    p = lifetime(history);

  const create = (
    <Button
      primary
      small={!!current}
      icon={Plus}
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
  );
  return (
    <Page title="Player profiles" scroll={false} tools={current ? create : undefined}>
      {!current ? (
        <ScrollView
          contentContainerStyle={[
            row,
            center,
            { flexGrow: 1, paddingHorizontal: compact ? 12 : 34, gap: compact ? 14 : 35 },
          ]}
        >
          <View
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={[center, { width: '41%', height: compact ? 155 : 216 }]}
          >
            {[2, 1, 0].map((id) => (
              <View
                key={id}
                style={{
                  position: 'absolute',
                  transform: [
                    { translateX: (id === 0 ? 0 : id === 1 ? -1 : 1) * (compact ? 52 : 78) },
                    { translateY: id ? (compact ? 12 : 18) : 0 },
                    { rotate: (id === 1 ? -20 : id === 2 ? 20 : 0) + 'deg' },
                  ],
                }}
              >
                <Token
                  color={prefs.colors[id]}
                  avatar={avatars[id]}
                  size={compact ? (id ? 92 : 119) : id ? 128 : 167}
                />
              </View>
            ))}
          </View>
          <View style={{ ...grow, gap: compact ? 9 : 15, alignItems: 'flex-start', maxWidth: 425 }}>
            <T title bold size={compact ? 'title' : 'display'} color={t.gold}>
              Your player card
            </T>
            <T color={t.ink}>
              Choose a name, colour and symbol. Select your profile when you sit down to keep your
              stats on this device, even as a guest.
            </T>
            {create}
          </View>
        </ScrollView>
      ) : (
        <>
          {list.length > 1 && (
            <ScrollView
              horizontal
              style={{ flexGrow: 0, flexShrink: 0 }}
              contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
            >
              {list.map((q) => (
                <Button
                  small
                  key={q.id}
                  primary={q === current}
                  label={q.avatar + '  ' + q.name}
                  on={() => choose(q.id)}
                />
              ))}
            </ScrollView>
          )}
          <View style={[row, grow, { alignItems: 'stretch', gap: compact ? 10 : 20 }]}>
            <LinearGradient
              colors={[t.surface, t.button]}
              style={{
                width: compact ? '34%' : '31%',
                borderRadius: t.radius,
                borderWidth: 1,
                borderColor: t.edge,
                overflow: 'hidden',
              }}
            >
              <View style={{ height: 5, backgroundColor: current.color }} />
              <ScrollView
                contentContainerStyle={[
                  center,
                  { flexGrow: 1, padding: compact ? 6 : 11, gap: compact ? 5 : 8 },
                ]}
              >
                <Token color={current.color} avatar={current.avatar} size={compact ? 68 : 96} />
                <T bold title size={compact ? 'lead' : 'title'} style={{ textAlign: 'center' }}>
                  {current.name}
                </T>
                <T color={t.muted} size="micro">
                  ID · {current.id}
                </T>
                <Button
                  icon={Pencil}
                  label="Edit"
                  small
                  on={() => {
                    set(current);
                    fail('');
                  }}
                />
              </ScrollView>
            </LinearGradient>
            <ScrollView
              key={current.id}
              style={grow}
              contentContainerStyle={{ gap: compact ? 10 : 14, paddingRight: 6, paddingBottom: 16 }}
            >
              <View style={[row, { justifyContent: 'space-between' }]}>
                <Tag>
                  Lifetime · {history.length} {history.length === 1 ? 'game' : 'games'}
                </Tag>
                <T bold size="small" color={t.muted}>
                  {p.bb.toFixed(1)} BB
                </T>
              </View>
              <View style={[wrap, { justifyContent: 'space-between' }]}>
                <T
                  title
                  bold
                  size={compact ? 'title' : 'display'}
                  color={p.net < 0 ? t.danger : t.gold}
                >
                  {signed(p.net)} chips
                </T>
                <T bold size={compact ? 'small' : 'body'}>
                  {p.wins} {p.wins === 1 ? 'win' : 'wins'} / {p.hands}{' '}
                  {p.hands === 1 ? 'hand' : 'hands'} · {percent(p.wins, p.hands)}
                </T>
              </View>
              <View
                style={[
                  wrap,
                  {
                    justifyContent: 'space-between',
                    paddingVertical: 10,
                    borderColor: t.edge,
                    borderTopWidth: 1,
                    borderBottomWidth: 1,
                  },
                ]}
              >
                {Object.entries({
                  Bet: p.bet,
                  Best: signed(p.best),
                  Worst: signed(p.worst),
                  Streak: p.streak,
                  Titles: p.champions,
                }).map(([label, value]) => (
                  <View key={label} style={{ gap: 3 }}>
                    <T size="small" color={t.muted}>
                      {label}
                    </T>
                    <T bold>{value}</T>
                  </View>
                ))}
              </View>
              <Stacks
                values={p.chart.slice(-101)}
                compact={compact}
                title="Net chips"
                unit="game"
              />
              {prefs.awards && (
                <View style={{ gap: 6 }}>
                  <View style={row}>
                    <Trophy color={t.gold} size={16} />
                    <Tag>Achievements</Tag>
                  </View>
                  {p.badges.length ? (
                    <View style={wrap}>
                      {p.badges.map((b) => (
                        <View
                          key={b}
                          style={{ backgroundColor: t.button, borderRadius: t.radius, padding: 8 }}
                        >
                          <T bold size="small" color={t.gold}>
                            {b}
                          </T>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <T size="small" color={t.muted}>
                      Win an all-in or three hands in a row to earn a badge.
                    </T>
                  )}
                </View>
              )}
              {!!history.length && <Tag>Recent games</Tag>}
              {history
                .slice()
                .reverse()
                .map((q) => (
                  <View
                    key={q.source}
                    style={{ gap: 4, paddingBottom: 10, borderBottomWidth: 1, borderColor: t.edge }}
                  >
                    <View style={row}>
                      <T bold style={grow}>
                        {q.table} · {q.tournament ? 'Tournament' : 'Table'}
                        {q.player.place ? ' · #' + q.player.place : ''}
                      </T>
                      <T bold color={q.player.net < 0 ? t.danger : t.gold}>
                        {signed(q.player.net)}
                      </T>
                    </View>
                    <T size="small" color={t.muted}>
                      {new Date(q.at).toLocaleDateString()} · {q.player.played}{' '}
                      {q.player.played === 1 ? 'hand' : 'hands'} · {q.player.wins}{' '}
                      {q.player.wins === 1 ? 'win' : 'wins'}
                    </T>
                  </View>
                ))}
            </ScrollView>
          </View>
        </>
      )}
      {draft && (
        <Overlay>
          <ScrollView contentContainerStyle={{ gap: 9 }} keyboardShouldPersistTaps="handled">
            <View style={row}>
              <Token size={62} avatar={draft.avatar} color={draft.color} />
              <Input
                style={grow}
                label="Profile name"
                value={draft.name}
                set={(name) => set({ ...draft, name })}
              />
            </View>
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
