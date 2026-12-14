import { Timer } from './competition';
import { View } from 'react-native';
import { Page, Tag, T, Panel, Button } from '@/components/ui';
import { TableBoard } from './table-board';
import { stageName } from '@/engine/schedule';
import type { Snapshot } from '@/room/host';
import { grow, row, useDesign } from '@/theme';
export function Central({ room, leave }: { room: Snapshot; leave: () => void }) {
  const s = room.board?.state,
    { t } = useDesign();
  return (
    <Page
      title={room.name}
      scroll={false}
      back={leave}
      tools={
        <>
          <Tag>Live · Spectator</Tag>
          <Button small label="Leave" on={leave} />
        </>
      }
    >
      {s ? (
        <>
          {room.board?.clock && <Timer b={room.board} />}
          <View style={row}>
            <T bold style={grow}>
              Hand {s.hand} · {s.result ? 'Complete' : stageName(s)}
            </T>
            <T>
              Level {s.level}　 SB {s.small}　 BB {s.big}
            </T>
          </View>
          <View
            style={grow}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <TableBoard
              s={s}
              known={room.community}
              open={() => {}}
              inspect={() => {}}
              angle={0}
              moment={s.result ? { kind: 'win' } : undefined}
              momentKey={room.board!.edited}
            />
          </View>
          <T bold size="lead" color={t.gold} style={{ textAlign: 'center' }}>
            {s.result
              ? s.players
                  .flatMap((p, i) => (s.result!.won[i] ? [p.name + ' +' + s.result!.won[i]] : []))
                  .join(' · ')
              : s.actor >= 0
                ? s.players[s.actor].name + ' to act'
                : s.stage === 4
                  ? 'Showdown'
                  : 'Waiting for the board'}
          </T>
        </>
      ) : (
        <Panel>
          <Tag>Waiting for the host</Tag>
          <T>{room.players.map((p) => p.name).join(' · ')}</T>
        </Panel>
      )}
    </Page>
  );
}
