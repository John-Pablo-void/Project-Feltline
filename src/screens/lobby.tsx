import { Invite } from './invite';
import { capacity } from '@/engine/schedule';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Seating, SideChoices, type DropSeat } from '@/components/seating';
import { Page, T, Overlay, Button, Tag } from '@/components/ui';
import { Users, Play, Wifi, Crown } from '@/components/icons';
import { row, grow, center, useDesign } from '@/theme';
import type { Snapshot } from '@/room/host';
import type { Room } from '@/room/room';

export function Lobby({
  info,
  room,
  code,
  leave,
}: {
  info: Snapshot;
  room: Room;
  code: string;
  leave: () => void;
}) {
  const { t } = useDesign();
  const { width } = useWindowDimensions();
  const compact = width < 720;
  const [inviting, invite] = useState(false);
  const [selection, pick] = useState<string>();
  const { players, host, me, dealer, connected, rules, savedHand } = info;
  const editable = host === me && !savedHand;
  const order = info.seats;
  const waiting = players.filter((_, i) => info.required[i] && !connected[i]);
  const ready = players.length >= 2 && !waiting.length;
  const picked = players.findIndex((q) => q.name === selection);
  const close = () => pick(undefined);
  const arrange: DropSeat = (from, to, side) => {
    close();
    room.manage((h) => h.arrange(from, to, side));
  };
  return (
    <Page
      title={compact ? 'Room' : info.name}
      scroll={false}
      back={leave}
      tools={
        <>
          {host === me && <Button small label="Invite" on={() => invite(true)} />}
          <View style={[row, { gap: 5 }]}>
            <Wifi color={t.gold} size={19} />
            <View testID="room-code">
              <T one bold size={compact ? 16 : 21} color={t.gold} style={{ letterSpacing: 1.6 }}>
                {inviting ? '•••• •••• ••••' : code}
              </T>
            </View>
          </View>
          {host === me ? (
            <Button
              small
              primary
              icon={Play}
              label={savedHand ? 'Resume table' : 'Start game'}
              disabled={!ready}
              on={() => room.manage((h) => h.start())}
            />
          ) : (
            <Button small label="Leave" on={leave} />
          )}
        </>
      }
    >
      {inviting && (
        <Invite code={code} display={room.view().display!} close={() => invite(false)} />
      )}
      <Seating
        seats={order}
        sides={info.sides}
        players={players}
        dealer={dealer}
        open={(id) => pick(players[id].name)}
        drop={editable ? arrange : undefined}
        render={(id, size) => (
          <View
            style={{
              ...center,
              width: '96%',
              height: Math.min(size.seatHeight - 3, 66),
              borderRadius: t.radius,
              borderWidth: id === me ? 2 : 1,
              borderColor: id === me ? t.gold : t.edge,
              backgroundColor: t.surface,
              paddingHorizontal: 6,
              gap: 3,
              boxShadow: t.shadow,
            }}
          >
            <View style={[row, { gap: 5 }]}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: players[id].color,
                }}
              />
              <T bold one size={compact ? 'small' : 'body'} style={{ flexShrink: 1 }}>
                {players[id].name}
              </T>
            </View>
            <T size="micro" one color={connected[id] ? t.gold : t.danger}>
              {id === dealer ? 'D · ' : ''}
              {id === me ? 'You · ' : ''}
              {id === host
                ? 'Host'
                : connected[id]
                  ? 'Ready'
                  : info.required[id]
                    ? 'Offline'
                    : 'Out'}
            </T>
          </View>
        )}
      >
        <View style={{ ...center, gap: 3, width: '47%' }}>
          <View style={row}>
            <Users color={t.gold} size={15} />
            <T bold one color={t.gold} size={compact ? 'small' : 'body'}>
              {connected.filter(Boolean).length} / {savedHand ? players.length : capacity(rules)}{' '}
              connected
              {savedHand ? ' · Hand ' + savedHand : ''}
            </T>
          </View>
          <T size="small" one>
            {rules.stack} chips · SB {rules.small} · BB {rules.big}
          </T>
          <T one size="micro" color={t.muted}>
            {rules.variant ?? 'Hold’em'} · Min bet {rules.open} ·{' '}
            {rules.mode === 'Off' ? 'Fixed blinds' : rules.mode + ' levels'}
          </T>
        </View>
      </Seating>
      <T
        one
        size="small"
        style={{ textAlign: 'center' }}
        color={waiting.length ? t.danger : t.muted}
      >
        {waiting.length
          ? 'Waiting for ' + waiting.map((q) => q.name).join(', ')
          : host !== me
            ? 'You are ' + players[me].name + ' · Waiting for the host to start'
            : savedHand
              ? 'Saved seats restored · Ready to continue'
              : players.length === 1
                ? 'Share the code with players on the same Wi-Fi.'
                : players.length < 4
                  ? 'Drag to any side · Tap a player for seats and dealer options'
                  : 'Drag to swap seats · Tap a seat to choose the dealer or remove a player'}
      </T>
      {players[picked] && (
        <Overlay>
          <Tag>
            Seat {order.indexOf(picked) + 1} · {connected[picked] ? 'Connected' : 'Offline'}
          </Tag>
          <T bold size="lead">
            {players[picked].name}
          </T>
          {editable && <SideChoices seats={order} sides={info.sides} id={picked} drop={arrange} />}
          {editable && (
            <View style={row}>
              <Button
                style={grow}
                label="Set dealer"
                icon={Crown}
                disabled={picked === dealer}
                on={() => {
                  room.manage((h) => h.button(picked));
                  close();
                }}
              />
              {picked !== host && (
                <Button
                  danger
                  style={grow}
                  label="Remove player"
                  on={() => {
                    room.remove(picked);
                    close();
                  }}
                />
              )}
            </View>
          )}
          <Button primary label="Close" on={close} />
        </Overlay>
      )}
    </Page>
  );
}
