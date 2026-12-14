import { View, TextInput } from 'react-native';
import { Search, X } from './icons';
import { Button } from './ui';
import { row, grow, useDesign } from '@/theme';

export function SearchBox({
  value,
  set,
  label,
}: {
  value: string;
  set: (value: string) => void;
  label: string;
}) {
  const { t, p } = useDesign();
  return (
    <View
      style={[
        row,
        {
          gap: 5,
          backgroundColor: t.bg,
          borderColor: t.edge,
          borderRadius: t.radius,
          borderWidth: 1,
          paddingLeft: 9,
        },
      ]}
    >
      <Search size={16} color={t.muted} />
      <TextInput
        value={value}
        onChangeText={set}
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={40}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={t.muted}
        returnKeyType="search"
        style={{
          ...grow,
          color: t.ink,
          fontFamily: 'Body',
          fontSize: 13 * p.font,
          minHeight: 40,
          paddingHorizontal: 3,
        }}
      />
      {!!value && <Button small plain only icon={X} label="Clear search" on={() => set('')} />}
    </View>
  );
}
