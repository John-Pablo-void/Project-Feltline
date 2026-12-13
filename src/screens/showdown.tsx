import { View, ScrollView } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { BookOpen, Check, Trophy, ListChecks, Layers } from '@/components/icons';
import { ranks, type State, type Action } from '@/engine/model';
import { pots, previewPot } from '@/engine/pots';
import { Panel, T, Tag, Button } from '@/components/ui';
import { row, grow, wrap, useDesign } from '@/theme';
import { potName, category } from '@/storage/journal';
export function Showdown({
  s,
  act,
  home,
}: {
  s: State;
  act: (a: Action) => void;
  home: () => void;
}) {
  const { t, move, p } = useDesign();
  const [selected, select] = useState(-1);
  const { list } = pots(s);
  const contenders = [...new Set(s.picks.flat())];
  const target = contenders.includes(selected) ? selected : contenders[0];
  const done = s.players.filter((v) => v.stack).length === 1;
  const result = s.result;
  if (result)
    return (
      <Animated.View
        entering={move ? FadeInUp.duration(320) : undefined}
        style={[row, grow, { alignItems: 'stretch' }]}
      >
        <View style={{ flex: 1, gap: 10 }}>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <Tag>
              {done ? 'Table champion' : result.uncontested ? 'Won by fold' : 'Hand complete'}
            </Tag>
            {result.pots.map((pot, i) => (
              <Panel key={i}>
                <Tag>
                  {potName(i)} {pot.length > 1 ? '· Split' : ''}
                </Tag>
                {pot.map((pay) => (
                  <View key={pay.id}>
                    <T bold size="lead">
                      {s.players[pay.id].name} +{pay.amount}
                    </T>
                    {category(s, pay.id) && <T>{category(s, pay.id)}</T>}
                  </View>
                ))}
              </Panel>
            ))}
            {s.refund && (
              <T>
                Uncalled {s.refund.amount} returned to {s.players[s.refund.id].name}
              </T>
            )}
          </ScrollView>
          <Button
            primary
            icon={done ? Trophy : Layers}
            label={done ? 'Finish game' : 'Next hand'}
            on={() => (done ? home() : act({ type: 'Next' }))}
          />
        </View>
        <Panel style={{ flex: 1.4 }}>
          <View style={row}>
            {['Player', 'Received', 'Net', 'Stack'].map((title, i) => (
              <T
                key={title}
                one
                bold
                size="micro"
                color={t.gold}
                style={{ flex: i === 0 ? 1.7 : 1, textTransform: 'uppercase', letterSpacing: 0.6 }}
              >
                {title}
              </T>
            ))}
          </View>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            {s.players.map((q, id) => {
              const change = result.delta[id];
              return (
                <View key={id} style={row}>
                  <T bold one style={{ flex: 1.7 }}>
                    {q.name}
                    {!q.stack ? ' ×' : ''}
                  </T>
                  <T one style={grow}>
                    {result.won[id]}
                  </T>
                  <T one bold style={grow} color={change < 0 ? t.danger : t.gold}>
                    {change > 0 ? '+' : ''}
                    {change}
                  </T>
                  <T one style={grow}>
                    {q.stack}
                  </T>
                </View>
              );
            })}
          </ScrollView>
        </Panel>
      </Animated.View>
    );

  const previews = list.map((pot, i) => previewPot(s, pot, i));
  return (
    <View style={[grow, row, { alignItems: 'stretch' }]}>
      <View style={{ flex: 1.1, gap: 8 }}>
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          {list.map((pot, i) => {
            const { payments, issue } = previews[i];
            return (
              <Panel key={i}>
                <Tag>
                  {potName(i)} pot · {pot.amount} · Select contenders
                </Tag>
                <View style={wrap}>
                  {pot.eligible.map((id) => {
                    const picked = s.picks[i].includes(id);
                    return (
                      <Button
                        key={id}
                        label={s.players[id].name}
                        icon={picked ? Check : undefined}
                        primary={picked}
                        style={{ flexGrow: 1, maxWidth: '100%' }}
                        on={() => {
                          act({ type: 'Pick', pot: i, id });
                          select(id);
                        }}
                      />
                    );
                  })}
                </View>
                {!!issue && (
                  <T size="small" color={s.picks[i].length ? t.danger : t.muted}>
                    {issue}
                  </T>
                )}
                {payments.map((pay) => (
                  <View key={pay.id} style={row}>
                    <Trophy size={18} color={t.gold} />
                    <T bold color={t.gold} style={{ flexShrink: 1 }}>
                      {s.players[pay.id].name} +{pay.amount}
                      {category(s, pay.id) ? ' ' + category(s, pay.id) : ''}
                    </T>
                  </View>
                ))}
                {payments.length > 1 && (
                  <T size="small" color={t.muted}>
                    Split only for an exact tie. Check kickers and deselect any weaker hands.
                  </T>
                )}
              </Panel>
            );
          })}
        </ScrollView>
        <Button
          primary
          icon={ListChecks}
          label="Review awards"
          disabled={previews.some(({ issue }) => !!issue)}
          on={() => act({ type: 'Award' })}
        />
      </View>
      <Panel style={{ ...grow, padding: 10, gap: 6 }}>
        <Tag>Hand rankings</Tag>
        {contenders.length ? (
          <ScrollView
            horizontal
            style={{ flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={{ ...row, paddingVertical: 3 }}
          >
            {contenders.map((id) => (
              <Button
                key={id}
                small
                primary={target === id}
                label={'Rank ' + s.players[id].name}
                on={() => select(id)}
              />
            ))}
          </ScrollView>
        ) : (
          <T size="small" color={t.muted}>
            Select a player to assign a hand.
          </T>
        )}
        <ScrollView style={grow} contentContainerStyle={{ ...wrap, gap: 4, paddingVertical: 2 }}>
          {ranks.map(([title], i) => (
            <Button
              key={title}
              small
              label={title}
              style={{ width: '48%', flexGrow: 1, minHeight: 36 * p.scale }}
              disabled={!contenders.length}
              primary={s.categories[target] === i}
              on={() =>
                act({ type: 'Rank', rank: s.categories[target] === i ? -1 : i, id: target })
              }
            />
          ))}
        </ScrollView>
        <Button
          label="Hand guide"
          icon={BookOpen}
          small
          on={() => router.push({ pathname: '/rulebook', params: { section: 'hands' } })}
        />
      </Panel>
    </View>
  );
}
