import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Token } from '@/components/menu-art';
import { Button, Input, T, Overlay } from '@/components/ui';
import { Colour } from '@/components/forms';
import { grow, row, wrap, useDesign } from '@/theme';
import { people } from '@/storage/preferences';
import { avatars, type Profile } from '@/storage/profiles';

export function ProfileEditor({
  initial,
  close,
  save,
}: {
  initial: Profile;
  close: () => void;
  save: (profile: Profile) => void;
}) {
  const { t } = useDesign();
  const [draft, set] = useState(initial),
    [tint, color] = useState(false),
    [error, fail] = useState('');
  return (
    <>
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
          <Button label="Cancel" on={close} />
          <Button
            primary
            label="Save profile"
            on={() => {
              try {
                people.put(draft);
                save({ ...draft, name: draft.name.trim() });
              } catch (e) {
                fail(String(e));
              }
            }}
          />
        </View>
      </Overlay>
      {tint && (
        <Colour
          current={draft.color}
          set={(color) => set({ ...draft, color })}
          close={() => color(false)}
        />
      )}
    </>
  );
}
