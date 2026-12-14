import { View, ScrollView } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { BookOpen, Check, Trophy, ListChecks } from '@/components/icons';
import { ranks, type State, type Action } from '@/engine/model';
import { pots, previewPot } from '@/engine/pots';
import { Panel, T, Tag, Button } from '@/components/ui';
import { row, grow, wrap, useDesign } from '@/theme';
import { potName, category } from '@/storage/journal';
export function Showdown({ s, act }: { s: State; act: (a: Action) => void }) {
  const { t, p } = useDesign();
  const [selected, select] = useState(-1);
  const { list } = pots(s);
  const contenders = [...new Set(s.picks.flat())];
  const target = contenders.includes(selected) ? selected : contenders[0];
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
          {ranks.map((_, slot) => {
            const i =
              s.rules.variant === 'Short Deck' && (slot === 3 || slot === 4) ? 7 - slot : slot;
            const title = ranks[i][0];
            return (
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
            );
          })}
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
