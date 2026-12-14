import { createContext, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { standard } from '@/engine/model';
import { Visual, visualDefaults, palette, row } from '@/theme';
import { Overlay, T, Button } from '@/components/ui';
import { profiles } from './profiles';
import { device } from './device';
import { archive } from './archive';
export const people = profiles(device);
export const disk = archive(device);
export const defaults = {
  ...visualDefaults,
  awards: true,
  quick: ['50%', '100%', '3 BB'],
  ruleset: standard,
  colors: palette,
};
export type Preferences = typeof defaults;
const Settings = createContext<{
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
} | null>(null);
export function useSettings() {
  return useContext(Settings)!;
}
export function Provider({ children }: { children: ReactNode }) {
  const [failure, setFailure] = useState('');
  const [prefs, setPrefs] = useState(() => {
    try {
      return disk.settings(defaults);
    } catch (e) {
      setFailure(String(e));
      return defaults;
    }
  });
  function update(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    try {
      disk.configure(next);
      setPrefs(next);
    } catch (e) {
      setFailure(String(e));
    }
  }
  return (
    <Settings.Provider value={{ prefs, update }}>
      <Visual.Provider value={prefs}>
        {children}
        {failure && (
          <Overlay>
            <T>Settings unavailable. {failure}</T>
            <View style={row}>
              <Button label="Dismiss" on={() => setFailure('')} />
            </View>
          </Overlay>
        )}
      </Visual.Provider>
    </Settings.Provider>
  );
}
