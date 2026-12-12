import { View, ScrollView } from 'react-native';
import { useState } from 'react';
import { ranks, type State, type Action } from '@/engine/model';
import { pots, split } from '@/engine/pots';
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
  const { t } = useDesign();
  const [selected, select] = useState(-1);
  const { list } = pots(s);
  const winners = [...new Set(s.picks.flat())];
  const target = winners.includes(selected) ? selected : winners[0];
  const done = s.players.filter((v) => v.stack).length === 1;
  const result = s.result;
  if (result)
    return (
      <View style={[row, grow, { alignItems: 'stretch' }]}>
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
            label={done ? 'Finish game' : 'Next hand'}
            on={() => (done ? home() : act({ type: 'Next' }))}
          />
        </View>
        <Panel style={{ flex: 1.4 }}>
          <Tag>Player · Received · Net · Stack</Tag>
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
      </View>
    );
  return (
    <View style={[grow, row, { alignItems: 'stretch' }]}>
      <View style={{ flex: 1.25, gap: 8 }}>
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          {list.map((pot, i) => (
            <Panel key={i}>
              <Tag>
                {potName(i)} pot · {pot.amount} · Choose winners
              </Tag>
              <View style={wrap}>
                {pot.eligible.map((id) => (
                  <Button
                    key={id}
                    label={s.players[id].name}
                    primary={s.picks[i].includes(id)}
                    on={() => {
                      act({ type: 'Pick', pot: i, id });
                      select(id);
                    }}
                  />
                ))}
              </View>
              {!!s.picks[i].length &&
                split(pot, s.picks[i], s.dealer, s.players.length).map((pay) => (
                  <T key={pay.id}>
                    {s.players[pay.id].name} +{pay.amount} {category(s, pay.id)}
                  </T>
                ))}
            </Panel>
          ))}
        </ScrollView>
        <Button
          primary
          label="Review awards"
          disabled={s.picks.some((v) => !v.length)}
          on={() => act({ type: 'Award' })}
        />
      </View>
      <Panel style={grow}>
        <Tag>Hand rankings · optional</Tag>
        {!!winners.length && (
          <ScrollView horizontal style={{ flexGrow: 0, minHeight: 46 }} contentContainerStyle={row}>
            {winners.map((id) => (
              <Button
                key={id}
                small
                primary={target === id}
                label={'Rank ' + s.players[id].name}
                on={() => select(id)}
              />
            ))}
          </ScrollView>
        )}
        <ScrollView contentContainerStyle={{ gap: 8 }}>
          {ranks.map(([title, text], i) => (
            <View key={title} style={{ gap: 2 }}>
              {winners.length ? (
                <Button
                  small
                  label={title}
                  primary={s.categories[target] === i}
                  on={() =>
                    act({ type: 'Rank', rank: s.categories[target] === i ? -1 : i, id: target })
                  }
                />
              ) : (
                <T bold>
                  {i + 1}. {title}
                </T>
              )}
              <T size="small" color={t.muted}>
                {text}
              </T>
            </View>
          ))}
        </ScrollView>
      </Panel>
    </View>
  );
}
