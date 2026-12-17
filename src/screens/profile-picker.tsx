import { useState } from 'react';
import { Keyboard, Modal, ScrollView, View } from 'react-native';
import { Button, Overlay, T, Tag } from '@/components/ui';
import { Plus, Users } from '@/components/icons';
import { people } from '@/storage/preferences';
import { avatars, uid, type Profile } from '@/storage/profiles';
import { grow, row, useDesign } from '@/theme';
import type { Member } from '@/engine/model';
import { ProfileEditor } from './profile-editor';

type Props = {
  pick: (p: Profile) => void;
  current?: string;
  local?: {
    player: Member;
    used: (string | undefined)[];
    guest?: () => void;
  };
};
export function ProfilePicker({ pick, current, local }: Props) {
  const { t } = useDesign();
  const [on, open] = useState(false),
    [draft, edit] = useState<Profile>(),
    [pending, confirm] = useState<Profile>();
  const list = people.all(),
    chosen = list.find((q) => q.id === current);
  if (!list.length && !local) return null;
  const attach = local && !local.guest;
  function close() {
    open(false);
    edit(undefined);
    confirm(undefined);
  }
  function select(profile: Profile) {
    if (attach) {
      edit(undefined);
      confirm(profile);
      return;
    }
    pick(profile);
    close();
  }
  return (
    <>
      <Button
        small
        icon={!chosen ? Users : undefined}
        primary={!!chosen}
        style={local && (current || attach) ? grow : undefined}
        label={
          chosen
            ? local
              ? chosen.avatar + '  ' + chosen.name + '  ·  Change profile'
              : chosen.avatar
            : attach
              ? 'Link profile'
              : 'Profile'
        }
        on={() => {
          Keyboard.dismiss();
          open(true);
        }}
      />
      {on && (
        <Modal transparent supportedOrientations={['landscape']} onRequestClose={close}>
          {draft ? (
            <ProfileEditor initial={draft} close={() => edit(undefined)} save={select} />
          ) : pending && local ? (
            <Overlay>
              <Tag>Link profile</Tag>
              <T>
                Save all of {local.player.name}’s results from this game to {pending.name}? The name
                stays the same. This link lasts for the whole game.
              </T>
              <View style={row}>
                <Button label="Cancel" on={close} />
                <Button
                  primary
                  style={grow}
                  label="Link results"
                  on={() => {
                    pick(pending);
                    close();
                  }}
                />
              </View>
            </Overlay>
          ) : (
            <Overlay>
              <View style={row}>
                <View style={grow}>
                  <Tag>{local ? 'Profile · ' + local.player.name : 'Use profile'}</Tag>
                </View>
                {local && (
                  <Button
                    small
                    icon={Plus}
                    label="New profile"
                    on={() =>
                      edit({
                        id: uid(),
                        color: local.player.color,
                        avatar: avatars[list.length % avatars.length],
                        name:
                          current || /^Player \d+$/.test(local.player.name)
                            ? ''
                            : local.player.name,
                      })
                    }
                  />
                )}
              </View>
              <ScrollView contentContainerStyle={{ gap: 6 }}>
                {!list.length && (
                  <T color={t.muted}>
                    Create a profile to track wins, chips and achievements across games. Guests can
                    play without a profile.
                  </T>
                )}
                {list.map((q) => {
                  const used = local?.used.includes(q.id) && current !== q.id;
                  return (
                    <Button
                      key={q.id}
                      primary={current === q.id}
                      disabled={used}
                      label={q.avatar + '  ' + q.name + (used ? ' · At table' : '')}
                      on={() => select(q)}
                    />
                  );
                })}
              </ScrollView>
              <View style={row}>
                <Button style={grow} label="Cancel" on={close} />
                {current && local?.guest && (
                  <Button
                    style={grow}
                    label="Play as guest"
                    on={() => {
                      local.guest?.();
                      close();
                    }}
                  />
                )}
              </View>
            </Overlay>
          )}
        </Modal>
      )}
    </>
  );
}
