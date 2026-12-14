import { useState } from 'react';
import { Modal, ScrollView } from 'react-native';
import { Button, Overlay, Tag } from '@/components/ui';
import { people } from '@/storage/preferences';
import type { Profile } from '@/storage/profiles';
export function ProfilePicker({ pick, current }: { pick: (p: Profile) => void; current?: string }) {
  const [on, open] = useState(false),
    list = people.all();
  if (!list.length) return null;
  return (
    <>
      <Button
        small
        label={list.find((p) => p.id === current)?.avatar ?? 'Profile'}
        on={() => open(true)}
      />
      {on && (
        <Modal transparent supportedOrientations={['landscape']} onRequestClose={() => open(false)}>
          <Overlay>
            <Tag>Use profile</Tag>
            <ScrollView contentContainerStyle={{ gap: 6 }}>
              {list.map((q) => (
                <Button
                  key={q.id}
                  label={q.avatar + '  ' + q.name}
                  on={() => {
                    pick(q);
                    open(false);
                  }}
                />
              ))}
            </ScrollView>
            <Button label="Cancel" on={() => open(false)} />
          </Overlay>
        </Modal>
      )}
    </>
  );
}
