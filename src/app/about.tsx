import { useState } from 'react';
import credits from '@/licenses.json';
import { Image, View } from 'react-native';
import { Page, Tag, T, Panel, Button } from '@/components/ui';
import { row, grow } from '@/theme';
export default function About() {
  const [read, toggle] = useState(false);
  return (
    <Page title="About">
      <View style={row}>
        <Image
          source={require('../../assets/crest.png')}
          resizeMode="contain"
          style={{ width: '38%', height: 195 }}
        />
        <Panel style={grow}>
          <Tag>Feltline · 1.8.3</Tag>
          <T bold size="lead">
            Poker Table Manager
          </T>
          <T>
            Play with physical cards and chips. Feltline tracks turns, bets and results offline.
            Choose winners manually or confirm cards in a room.
          </T>
          <T>
            All points are fictional and have no monetary value. Saves stay on this device. Export
            backups before uninstalling.
          </T>
          <T size="small">Set in Cinzel and Manrope · Open Font License. Icons by Lucide.</T>
          <Button
            label={read ? 'Hide licences' : 'Open-source licences'}
            on={() => toggle(!read)}
          />
        </Panel>
      </View>
      {read && (
        <Panel>
          <T size="small">{credits.join('\n\n')}</T>
        </Panel>
      )}
    </Page>
  );
}
