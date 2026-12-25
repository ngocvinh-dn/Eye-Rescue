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
  toastBg: string
  toastGlow: string
  toastBorder: string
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
    toastBg: 'rgba(24, 38, 34, 0.96)',
    toastGlow: 'rgba(81, 158, 138, 0.16)',
    toastBorder: 'rgba(135, 213, 191, 0.24)',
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
    toastBg: 'rgba(20, 34, 31, 0.96)',
    toastGlow: 'rgba(84, 168, 147, 0.16)',
    toastBorder: 'rgba(135, 213, 191, 0.24)',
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
    subtitle: 'Hoàng hôn trầm lọc xanh',
    isDark: false,
    previewSwatches: ['#FBF6EE', '#8C4A32', '#D9A36A'],
    overlayBg: '#16110E',
    overlayRadial: 'rgba(140, 74, 50, 0.30)',
    overlayCardBg: 'rgba(34, 25, 20, 0.92)',
    overlayCardBorder: '#4F392D',
    toastBg: 'rgba(43, 33, 27, 0.96)',
    toastGlow: 'rgba(180, 118, 84, 0.16)',
    toastBorder: 'rgba(231, 183, 146, 0.25)',
    eyeHalo: '#6B3623',
    eyeIrisOuter: '#9E573D',
    eyeIrisInner: '#C9825E',
    eyeAccent: '#E7B792',
    eyeWarm: '#F0C78A',
    trackGlow: '#6B3623',
    trackDash: '#E7B792',
    trackArrow: '#F0C78A'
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
    toastBg: 'rgba(32, 30, 50, 0.96)',
    toastGlow: 'rgba(152, 134, 223, 0.17)',
    toastBorder: 'rgba(196, 183, 250, 0.25)',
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
    toastBg: 'rgba(21, 37, 50, 0.96)',
    toastGlow: 'rgba(86, 162, 206, 0.16)',
    toastBorder: 'rgba(142, 208, 242, 0.24)',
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
