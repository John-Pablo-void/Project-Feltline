import { Image, View, useWindowDimensions, ScrollView } from 'react-native';
import { router } from 'expo-router';
import {
  Users,
  Wifi,
  PlusCircle,
  Layers,
  Settings2,
  BookOpen,
  Info,
  Spade,
  Diamond,
  Heart,
  Club,
} from '@/components/icons';
import { Surface, T, Button } from '@/components/ui';
import { row, center, useDesign } from '@/theme';
export default function Home() {
  const { t, p } = useDesign();
  const { width, height } = useWindowDimensions();
  const unit = Math.min(width / 850, height / 444, 1.65);
  const line = { height: 1, flex: 1, backgroundColor: t.shade, opacity: 0.7 };
  return (
    <Surface style={center}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 10,
          borderWidth: 1,
          borderColor: t.edge,
          borderRadius: 18,
        }}
      />
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            top: i < 2 ? 16 : undefined,
            bottom: i >= 2 ? 16 : undefined,
            left: i % 2 ? undefined : 16,
            right: i % 2 ? 16 : undefined,
            width: 10,
            height: 10,
            backgroundColor: t.shade,
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
      <View style={[row, { width: '88%', maxWidth: 1200, height: '88%', gap: '7%' }]}>
        <View style={[center, { flex: 1 }]}>
          <Image
            source={require('../../assets/crest.png')}
            resizeMode="contain"
            style={{ width: '100%', height: 180 * unit }}
          />
          <T
            title
            one
            size={66 * unit}
            color={t.gold}
            style={{
              letterSpacing: 2 * unit,
              marginTop: -9 * unit,
              textShadowColor: t.bg,
              textShadowRadius: 5,
              textShadowOffset: { width: 0, height: 3 },
            }}
          >
            FELTLINE
          </T>
          <T bold one size={13 * unit} style={{ letterSpacing: 2.4 * unit }}>
            POKER TABLE MANAGER
          </T>
          <View style={[row, { marginTop: 17 * unit, width: '75%', gap: 12 }]}>
            <View style={line} />
            {[Spade, Heart, Diamond, Club].map((Icon, i) => (
              <Icon key={i} size={15 * unit} fill={t.gold} color={t.gold} />
            ))}
            <View style={line} />
          </View>
        </View>
        <ScrollView
          style={{ flexGrow: 0, width: '39%' }}
          contentContainerStyle={{ gap: 8 * unit, padding: 6 }}
          showsVerticalScrollIndicator={false}
        >
          <Button
            big
            primary
            label="New Game"
            icon={PlusCircle}
            style={{ height: 53 * unit }}
            on={() => router.push('/new')}
          />
          <Button
            big
            label="Multi-phone"
            icon={Wifi}
            style={{ height: 47 * unit }}
            on={() => router.push('/room')}
          />
          <Button
            big
            label="Saved Games"
            icon={Layers}
            style={{ height: 47 * unit }}
            on={() => router.push('/saved')}
          />
          <Button
            big
            label="Settings"
            icon={Settings2}
            style={{ height: 47 * unit }}
            on={() => router.push('/settings')}
          />
          <Button
            big
            label="Profiles"
            icon={Users}
            style={{ height: 47 * unit }}
            on={() => router.push('/profiles')}
          />
          {p.rules && (
            <Button
              big
              label="Rulebook"
              icon={BookOpen}
              style={{ height: 47 * unit }}
              on={() => router.push('/rulebook')}
            />
          )}
          <Button
            big
            label="About"
            icon={Info}
            style={{ height: 47 * unit }}
            on={() => router.push('/about')}
          />
        </ScrollView>
      </View>
    </Surface>
  );
}
