import { useState, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  Text,
  TextInput,
  View,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  type TextStyle,
  type ViewStyle,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Facing } from './facing';
import { ChevronLeft, ChevronRight, type LucideIcon } from '@/components/icons';
import { useDesign, center, row, grow, type as sizes } from '@/theme';

type Content = { children: ReactNode; style?: ViewStyle };
export function T({
  children,
  size = 'body',
  color,
  bold,
  title,
  style,
  one = false,
}: {
  children: ReactNode;
  size?: keyof typeof sizes | number;
  color?: string;
  bold?: boolean;
  title?: boolean;
  style?: TextStyle;
  one?: boolean;
}) {
  const { t, p } = useDesign();
  return (
    <Text
      numberOfLines={one ? 1 : undefined}
      adjustsFontSizeToFit={one}
      minimumFontScale={0.65}
      style={[
        {
          color: color ?? t.ink,
          fontFamily: title ? t.title : bold ? 'Bold' : 'Body',
          fontSize: (typeof size === 'number' ? size : sizes[size]) * p.font * (p.large ? 1.18 : 1),
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Tag({ children }: { children: ReactNode }) {
  const { t } = useDesign();
  return (
    <T size="micro" bold color={t.gold} style={{ textTransform: 'uppercase', letterSpacing: 1.55 }}>
      {children}
    </T>
  );
}
export function Button({
  label,
  accessibilityLabel,
  icon: Icon,
  on,
  primary = false,
  danger = false,
  disabled = false,
  style,
  big = false,
  angle,
  compact = false,
  small = false,
  plain = false,
  only = false,
}: {
  label: string;
  accessibilityLabel?: string;
  icon?: LucideIcon;
  on: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  big?: boolean;
  angle?: number;
  compact?: boolean;
  small?: boolean;
  plain?: boolean;
  only?: boolean;
}) {
  const { p, t, move } = useDesign();
  const [down, press] = useState(false);
  const ink = primary ? t.dark : danger ? t.danger : t.ink,
    accent = primary ? t.dark : danger ? t.danger : t.gold;
  const r = t.radius;
  const solid = primary && p.theme === 'Light';
  const fill = plain ? 'transparent' : primary ? t.gold : t.button;
  const tilted = angle !== undefined && angle % 180 !== 0;
  const content = (
    <>
      {Icon && (
        <Icon
          color={accent}
          size={(big ? (compact ? 19 : 24) : compact || tilted ? 16 : 19) * p.scale}
          strokeWidth={2}
        />
      )}
      {!only && (
        <T
          one
          bold
          size={big ? (compact ? 'body' : 'lead') : small || compact || tilted ? 'small' : 'body'}
          color={ink}
          style={big ? grow : { flexShrink: 1 }}
        >
          {label}
        </T>
      )}
      {big && !compact && <ChevronRight size={19} color={accent} />}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={on}
      hitSlop={small ? 4 : 0}
      onPressIn={() => press(true)}
      onPressOut={() => press(false)}
      style={[
        {
          minHeight: angle !== undefined ? 66 : (small ? 38 : 46) * p.scale,
          minWidth: small ? 38 : 46,
          opacity: disabled ? 0.42 : down ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Animated.View
        style={{
          flex: 1,
          transitionProperty: 'transform',
          transitionDuration: move ? 110 : 0,
          transform: [{ scale: down && move ? 0.97 : 1 }],
          borderRadius: r,
          backgroundColor: fill,
          boxShadow: plain ? undefined : t.shadow,
        }}
      >
        <LinearGradient
          colors={
            plain || solid ? [fill, fill] : primary ? [t.gold, t.shade] : [t.button, t.surface]
          }
          style={[
            row,
            center,
            {
              flex: 1,
              paddingHorizontal: big
                ? compact
                  ? 10
                  : 18
                : only
                  ? 0
                  : compact
                    ? 4
                    : small
                      ? 7
                      : 12,
              borderWidth: plain || primary ? 0 : 1,
              backgroundColor: solid ? fill : undefined,
              overflow: 'hidden',
              borderColor: danger ? t.danger : t.edge,
              borderRadius: r,
              gap: big ? (compact ? 8 : 15) : compact ? 4 : 6,
            },
          ]}
        >
          {angle === undefined ? (
            content
          ) : (
            <Facing
              angle={angle}
              testID="action-label"
              fitHeight={58}
              style={{
                flexDirection: tilted ? 'column' : 'row',
                gap: tilted ? 2 : 6,
                maxWidth: '100%',
              }}
            >
              {content}
            </Facing>
          )}
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}
export function Panel({ children, style }: Content) {
  const { t } = useDesign();
  return (
    <View
      style={[
        {
          padding: 14,
          backgroundColor: t.surface,
          borderRadius: t.radius,
          borderWidth: 1,
          borderColor: t.edge,
          gap: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Input({
  label,
  value,
  set,
  numeric = false,
  style,
  max = 24,
  placeholder,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  numeric?: boolean;
  style?: ViewStyle;
  max?: number;
  placeholder?: string;
}) {
  const { t, p } = useDesign();
  return (
    <View style={[{ gap: 4 }, style]}>
      <T size="small" color={t.muted}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        maxLength={max}
        autoCorrect={false}
        selectTextOnFocus={numeric}
        keyboardType={numeric ? 'number-pad' : 'default'}
        style={{
          fontFamily: 'Bold',
          fontSize: sizes.body * p.font,
          minHeight: 44,
          color: t.ink,
          backgroundColor: t.bg,
          paddingHorizontal: 12,
          borderRadius: t.radius,
          borderWidth: 1,
          borderColor: t.edge,
        }}
      />
    </View>
  );
}
export function Surface({ children, style }: Content) {
  const { t, p, move, arcade } = useDesign();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, overflow: 'hidden' }}>
      {p.theme === 'Casino' ? (
        <Image
          source={require('../../assets/felt.jpg')}
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        />
      ) : arcade ? (
        <Animated.Image
          source={require('../../assets/wave.jpg')}
          style={{
            position: 'absolute',
            top: '-20%',
            left: '-20%',
            width: '140%',
            height: '140%',
            animationName:
              move && p.ambient
                ? {
                    from: { transform: [{ rotate: '-6deg' }] },
                    to: { transform: [{ rotate: '6deg' }] },
                  }
                : undefined,
            animationDuration: 18000,
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
          }}
        />
      ) : (
        <LinearGradient colors={[t.bg, t.surface]} style={StyleSheet.absoluteFill} />
      )}
      <SafeAreaView style={[grow, style]}>{children}</SafeAreaView>
    </View>
  );
}
export function Page({
  title,
  children,
  tools,
  back,
  scroll = true,
}: {
  title: string;
  children: ReactNode;
  tools?: ReactNode;
  back?: () => void;
  scroll?: boolean;
}) {
  const { height } = useWindowDimensions();
  return (
    <Surface>
      <KeyboardAvoidingView style={grow} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View
          style={{
            flex: 1,
            padding: height < 360 ? 8 : 14,
            gap: 8,
            width: '100%',
            maxWidth: 1220,
            alignSelf: 'center',
          }}
        >
          <View style={row}>
            <Button
              label="Back"
              icon={ChevronLeft}
              only
              on={back ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            />
            <T title one size="title" style={grow}>
              {title}
            </T>
            {tools}
          </View>
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
            >
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </View>
      </KeyboardAvoidingView>
    </Surface>
  );
}
// Match the nearest table edge to preserve the shape of the keypad.
export function dialogEdge(angle = 0) {
  return Math.round(angle / 90) * 90;
}
export function Overlay({ children, style, angle = 0 }: Content & { angle?: number }) {
  const { move } = useDesign();
  const bounds = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const edge = dialogEdge(angle);
  const across = Math.abs(edge) === 90;
  const width = bounds.height - insets.top - insets.bottom - 20;
  const height = bounds.width - insets.left - insets.right - 20;
  const panel = (
    <Panel style={{ maxHeight: '100%', width: '100%', maxWidth: 540, ...style }}>{children}</Panel>
  );
  return (
    <Animated.View
      entering={move ? FadeIn.duration(140) : undefined}
      style={[
        StyleSheet.absoluteFill,
        center,
        { backgroundColor: '#010b10cf', padding: 8, zIndex: 100 },
      ]}
    >
      {edge === 0 ? (
        panel
      ) : (
        <View
          testID="oriented-dialog"
          style={[
            center,
            {
              width: across ? width : '100%',
              height: across ? height : '100%',
              transform: [{ rotate: edge + 'deg' }],
            },
          ]}
        >
          {panel}
        </View>
      )}
    </Animated.View>
  );
}
