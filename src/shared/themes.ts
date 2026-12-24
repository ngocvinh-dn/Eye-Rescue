import type { ThemeId } from './types'

export interface ThemePalette {
  id: ThemeId
  name: string
  subtitle: string
  isDark: boolean
  previewSwatches: [string, string, string]
  overlayBg: string
  overlayRadial: string
  overlayCardBg: string
  overlayCardBorder: string
  eyeHalo: string
  eyeIrisOuter: string
  eyeIrisInner: string
  eyeAccent: string
  eyeWarm: string
  trackGlow: string
  trackDash: string
  trackArrow: string
}

export const THEME_ORDER: readonly ThemeId[] = [
  'sage',
  'pine',
  'sunset',
  'lavender',
  'ocean'
] as const

export const THEMES: Record<ThemeId, ThemePalette> = {
  sage: {
    id: 'sage',
    name: 'Sage Mist',
    subtitle: 'Xanh ngọc dịu sáng',
    isDark: false,
    previewSwatches: ['#F5F8F4', '#006250', '#FFB872'],
    overlayBg: '#08100E',
    overlayRadial: 'rgba(32, 89, 75, 0.36)',
    overlayCardBg: 'rgba(18, 28, 26, 0.92)',
    overlayCardBorder: '#2A3B36',
    eyeHalo: '#20594B',
    eyeIrisOuter: '#2A7B68',
    eyeIrisInner: '#519E8A',
    eyeAccent: '#87D5BF',
    eyeWarm: '#FFB872',
    trackGlow: '#20594B',
    trackDash: '#87D5BF',
    trackArrow: '#FFB872'
  },
  pine: {
    id: 'pine',
    name: 'Midnight Pine',
    subtitle: 'Rừng đêm êm mắt',
    isDark: true,
    previewSwatches: ['#0D1514', '#87D5BF', '#FFB872'],
    overlayBg: '#070E0D',
    overlayRadial: 'rgba(42, 123, 104, 0.34)',
    overlayCardBg: 'rgba(15, 24, 22, 0.94)',
    overlayCardBorder: '#293B36',
    eyeHalo: '#20594B',
    eyeIrisOuter: '#2A7B68',
    eyeIrisInner: '#54A893',
    eyeAccent: '#87D5BF',
    eyeWarm: '#FFB872',
    trackGlow: '#20594B',
    trackDash: '#87D5BF',
    trackArrow: '#FFB872'
  },
  sunset: {
    id: 'sunset',
    name: 'Warm Apricot',
    subtitle: 'Hoàng hôn ấm lọc xanh',
    isDark: false,
    previewSwatches: ['#FBF6EE', '#B8532A', '#E6A14A'],
    overlayBg: '#16100C',
    overlayRadial: 'rgba(163, 84, 42, 0.34)',
    overlayCardBg: 'rgba(30, 21, 16, 0.92)',
    overlayCardBorder: '#4A3428',
    eyeHalo: '#7D3E1E',
    eyeIrisOuter: '#C46432',
    eyeIrisInner: '#E59052',
    eyeAccent: '#F6BE84',
    eyeWarm: '#FFD27D',
    trackGlow: '#7D3E1E',
    trackDash: '#F6BE84',
    trackArrow: '#FFD27D'
  },
  lavender: {
    id: 'lavender',
    name: 'Twilight Lavender',
    subtitle: 'Oải hương tối thư giãn',
    isDark: true,
    previewSwatches: ['#141320', '#B4A2F8', '#F5B8C8'],
    overlayBg: '#0E0D17',
    overlayRadial: 'rgba(107, 89, 179, 0.34)',
    overlayCardBg: 'rgba(23, 21, 38, 0.92)',
    overlayCardBorder: '#3A3558',
    eyeHalo: '#4C3E82',
    eyeIrisOuter: '#6D5BB8',
    eyeIrisInner: '#9886DF',
    eyeAccent: '#C4B7FA',
    eyeWarm: '#F5B8C8',
    trackGlow: '#4C3E82',
    trackDash: '#C4B7FA',
    trackArrow: '#F5B8C8'
  },
  ocean: {
    id: 'ocean',
    name: 'Nordic Ocean',
    subtitle: 'Đại dương sương mát',
    isDark: false,
    previewSwatches: ['#F1F6FA', '#1D5E87', '#E88B68'],
    overlayBg: '#09131B',
    overlayRadial: 'rgba(29, 94, 135, 0.38)',
    overlayCardBg: 'rgba(14, 26, 36, 0.92)',
    overlayCardBorder: '#274054',
    eyeHalo: '#1B4D70',
    eyeIrisOuter: '#2772A3',
    eyeIrisInner: '#56A2CE',
    eyeAccent: '#8ED0F2',
    eyeWarm: '#F4A07B',
    trackGlow: '#1B4D70',
    trackDash: '#8ED0F2',
    trackArrow: '#F4A07B'
  }
}
