import { createContext, useContext } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

export const themes = {
  Casino: {
    bg: '#041f1b',
    surface: '#092d27',
    button: '#15463b',
    edge: '#6c7652',
    ink: '#fff6dc',
    muted: '#b2cfc0',
    gold: '#ffd887',
    shade: '#c99043',
    dark: '#251708',
    danger: '#ff9385',
    felt: '#115540',
    chip: '#ba3c31',
    card: '#a22c33',
    small: '#6bd4c8',
    big: '#ffbc62',
    title: 'Cinzel',
    radius: 11,
    shadow: '0 4px 9px #00000055',
  },
  Dark: {
    bg: '#101319',
    surface: '#1b2029',
    button: '#29303e',
    edge: '#475365',
    ink: '#f6f7fb',
    muted: '#bdc5d0',
    gold: '#a6dcff',
    shade: '#79b0df',
    dark: '#091427',
    danger: '#ffa099',
    felt: '#222b37',
    chip: '#6280d0',
    card: '#354e74',
    small: '#80e5bf',
    big: '#cabaff',
    title: 'Bold',
    radius: 16,
    shadow: '0 2px 6px #00000033',
  },
  Light: {
    bg: '#eee6d6',
    surface: '#fffcf4',
    button: '#f7efdf',
    edge: '#bfac8f',
    ink: '#211e1a',
    muted: '#5b5248',
    gold: '#185f57',
    shade: '#10403b',
    dark: '#fffbed',
    danger: '#991e31',
    felt: '#d4e5d7',
    chip: '#136358',
    card: '#256354',
    small: '#6bd4c8',
    big: '#e2b356',
    title: 'Cinzel',
    radius: 20,
    shadow: '0 3px 8px #33220b24',
  },
  Mirage: {
    bg: '#170d39',
    surface: '#241749',
    button: '#422659',
    edge: '#bc689e',
    ink: '#fff8eb',
    muted: '#e8c9fa',
    gold: '#ffdb65',
    shade: '#ff886b',
    dark: '#27132b',
    danger: '#ffadcd',
    felt: '#263359',
    chip: '#f3327c',
    card: '#6646c2',
    small: '#6cf4ee',
    big: '#ff95c0',
    title: 'Bold',
    radius: 6,
    shadow: '0 4px 0 #120529',
  },
};
export const palette = [
  '#ff7465',
  '#5bcaff',
  '#f8ca4f',
  '#5bdeb0',
  '#cf96ff',
  '#f59247',
  '#f485bd',
  '#9dafff',
  '#c8eb69',
  '#91eafa',
];
export const accessible = [
  '#e69f00',
  '#56b4e9',
  '#009e73',
  '#f0e442',
  '#0072b2',
  '#d55e00',
  '#cc79a7',
  '#fafafa',
  '#96abbb',
  '#c6a9ff',
];
export type Theme = keyof typeof themes;
export const visualDefaults = {
  theme: 'Casino' as Theme,
  scale: 1,
  font: 1,
  large: false,
  contrast: false,
  reduced: false,
  accessible: false,
  motion: true,
  particles: true,
  ambient: true,
  intensity: 1,
  duration: 1500,
  haptics: true,
  sound: false,
  table: 'Classic',
  cards: 'Diamond',
  chips: 'Striped',
  names: true,
  counts: true,
  stacks: true,
  hands: true,
  folded: true,
  out: true,
  menu: true,
  rules: true,
  confirm: false,
  handoff: false,
  auto: true,
  by: false,
};
export const Visual = createContext(visualDefaults);
export function useDesign() {
  const p = useContext(Visual),
    sys = useReducedMotion();
  const t = themes[p.theme];
  const color = p.contrast
    ? { ...t, ink: p.theme === 'Light' ? '#000000' : '#ffffff', muted: t.ink, edge: t.gold }
    : t;
  return { p, t: color, move: p.motion && !p.reduced && !sys, arcade: p.theme === 'Mirage' };
}
export const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
export const wrap = { ...row, flexWrap: 'wrap' } as const;
export const center = { alignItems: 'center', justifyContent: 'center' } as const;
export const grow = { flex: 1 };
export const dims = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, hit: 48 };
export const type = { micro: 11, small: 13, body: 15, lead: 18, title: 22, display: 30 };
