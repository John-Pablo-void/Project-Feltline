import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button, Overlay, T } from '@/components/ui';
import {
  Smartphone,
  ChartColumn,
  Undo2,
  Redo2,
  BookOpen,
  Settings2,
  History,
  Home,
  Save,
  Play,
  Spade,
} from '@/components/icons';
import { useDesign, row, center, grow } from '@/theme';

type MenuProps = {
  id: string;
  guest?: boolean;
  solo?: () => void;
  undo?: () => void;
  redo?: () => void;
  home: () => void;
  close: () => void;
};

export function TableMenu({ id, undo, redo, home, close, guest, solo }: MenuProps) {
  const { p, t } = useDesign();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = height - insets.top - insets.bottom - 16;
  const compact = available < 366;
  const count = p.rules ? 8 : 7;
  // Leave room for the header, gaps and shadows. On short screens keep Resume pinned.
  const room = (available - (compact ? 34 : 84)) / count;
  const minHeight = Math.max(Math.round(34 * p.scale), Math.min(50, Math.floor(room)));
  const control = { minHeight, width: '100%' as const };
  const items = [
    {
      label: 'Settings',
      icon: Settings2,
      on: () => router.push({ pathname: '/settings', params: { inGame: 'yes' } }),
    },
    ...(p.rules ? [{ label: 'Rulebook', icon: BookOpen, on: () => router.push('/rulebook') }] : []),
    ...(guest
      ? [{ label: 'Leave room', icon: Home, on: home }]
      : [
          {
            label: 'History',
            icon: History,
            on: () => router.push({ pathname: '/history', params: { id } }),
          },
          {
            label: 'Statistics',
            icon: ChartColumn,
            on: () => router.push({ pathname: '/statistics', params: { id } }),
          },
          { label: solo ? 'Pause & save' : 'Save and exit', icon: Save, on: home },
          solo
            ? { label: 'One phone', icon: Smartphone, on: solo }
            : { label: 'Main menu', icon: Home, on: home },
        ]),
  ];
  return (
    <Overlay
      style={{
        width: '25%',
        minWidth: 184,
        maxWidth: 350,
        maxHeight: available,
        borderColor: t.gold,
        paddingHorizontal: 9,
        paddingVertical: compact ? 4 : 9,
        gap: compact ? 3 : 5,
        boxShadow: t.shadow,
      }}
    >
      {!compact && (
        <View testID="table-menu" style={[row, center, { gap: 6, paddingVertical: 1 }]}>
          <Spade size={15} color={t.gold} fill={t.gold} />
          <T bold size="small" color={t.gold}>
            Table menu
          </T>
          <T size="micro" color={t.muted}>
            {guest ? 'Guest' : 'Saved'}
          </T>
        </View>
      )}
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ gap: compact ? 2 : 4, paddingVertical: 2, paddingHorizontal: 3 }}
      >
        {items.map(({ label, icon, on }) => (
          <Button
            key={label}
            icon={icon}
            label={label}
            style={control}
            on={() => {
              close();
              on();
            }}
          />
        ))}
        {!guest && (
          <View style={row}>
            <Button
              only
              label="Undo"
              icon={Undo2}
              disabled={!undo}
              style={{ ...grow, minHeight }}
              on={() => {
                close();
                undo?.();
              }}
            />
            <Button
              only
              label="Redo"
              icon={Redo2}
              disabled={!redo}
              style={{ ...grow, minHeight }}
              on={() => {
                close();
                redo?.();
              }}
            />
          </View>
        )}
      </ScrollView>
      <View style={row}>
        <Button
          label="Resume"
          primary
          icon={Play}
          style={{ ...grow, minHeight: Math.max(compact ? 35 : 40, minHeight) }}
          on={close}
        />
      </View>
    </Overlay>
  );
}
