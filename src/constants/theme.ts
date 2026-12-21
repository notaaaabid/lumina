import { StyleSheet } from 'react-native';

// ============================================================================
// LUMINA DESIGN SYSTEM TOKENS
// Unified Pastel-Pop Educational Design System
// "Learn at your own pace."
// ============================================================================

export const Colors = {
  // Brand Ink (Primary CTAs, Floating Nav, Bold Typography)
  ink: '#141418',
  inkSoft: '#27272F',

  // Pastel Pop Palette (Reference-Driven)
  lavender: '#CBB8FF',
  lavenderLight: '#EFEAFF',
  lavenderSoft: '#F6F3FF',
  lavenderDark: '#5A3FD6',

  orchid: '#F4BEF7',
  orchidLight: '#FDF0FE',
  orchidDark: '#9A2BA6',

  butter: '#FFE37D',
  butterLight: '#FFF6D6',
  butterDark: '#8E6200',

  mint: '#BCEFD0',
  mintLight: '#E8FAEF',
  mintDark: '#177A49',

  sky: '#BEE4FF',
  skyLight: '#EAF6FF',
  skyDark: '#0C67A3',

  peach: '#FFD6BA',
  peachLight: '#FFF0E6',
  peachDark: '#A54A12',

  // Semantic Primary (Mint-Emerald for completion, streaks & positive progress)
  primary: '#22A86B',
  primaryDark: '#177A49',
  primaryLight: '#E5FAEE',

  // Subject & Semantic Accents
  blue: '#38A3F1',
  blueDark: '#0C67A3',
  blueLight: '#EAF6FF',

  yellow: '#FFD84D',
  yellowDark: '#A37000',
  yellowLight: '#FFF6D6',

  orange: '#FF944D',
  orangeDark: '#A54A12',
  orangeLight: '#FFF0E6',

  red: '#F04D57',
  redDark: '#C8232C',
  redLight: '#FFECEE',

  purple: '#8B6CF6',
  purpleDark: '#5A3FD6',
  purpleLight: '#EFEAFF',

  teal: '#19B5A0',
  tealDark: '#0E7C6D',
  tealLight: '#E4F9F5',

  // Neutral Surfaces & Borders
  background: '#F7F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EFF7',
  card: '#FFFFFF',
  cardBorder: '#E8E6F0',
  cardBevel: '#E2E0EC',

  textPrimary: '#141418',
  textSecondary: '#6E6D7A',
  textMuted: '#9E9DAB',
  textInverse: '#FFFFFF',

  border: '#E8E6F0',
  borderDark: '#141418',
  divider: '#EFEFF5',

  // States
  success: '#22A86B',
  successLight: '#E5FAEE',
  warning: '#FFD84D',
  warningLight: '#FFF6D6',
  error: '#F04D57',
  errorLight: '#FFECEE',
  info: '#38A3F1',
  infoLight: '#EAF6FF',

  // High contrast mode overrides (ASD Accessibility)
  highContrast: {
    background: '#FFFFFF',
    textPrimary: '#000000',
    textSecondary: '#222222',
    border: '#000000',
    primary: '#141418',
  },
} as const;

export const SubjectTheme = {
  math: {
    name: 'Mathematics',
    primary: Colors.blue,
    dark: Colors.blueDark,
    light: Colors.skyLight,
    pastel: Colors.sky,
    icon: 'calculator',
  },
  english: {
    name: 'English',
    primary: Colors.purple,
    dark: Colors.lavenderDark,
    light: Colors.lavenderLight,
    pastel: Colors.lavender,
    icon: 'book-open',
  },
  general: {
    name: 'General Knowledge',
    primary: Colors.yellow,
    dark: Colors.butterDark,
    light: Colors.butterLight,
    pastel: Colors.butter,
    icon: 'compass',
  },
  lifeskills: {
    name: 'Life Skills',
    primary: Colors.orange,
    dark: Colors.peachDark,
    light: Colors.peachLight,
    pastel: Colors.peach,
    icon: 'heart',
  },
  ai: {
    name: 'AI Companion',
    primary: Colors.teal,
    dark: Colors.tealDark,
    light: Colors.tealLight,
    pastel: Colors.mint,
    icon: 'sparkles',
  },
} as const;

export const FontFamily = {
  regular: 'BricolageGrotesque_400Regular',
  medium: 'BricolageGrotesque_500Medium',
  semibold: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
  extrabold: 'BricolageGrotesque_800ExtraBold',
} as const;

export const Typography = {
  display: {
    fontFamily: FontFamily.extrabold,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800' as const,
    letterSpacing: -0.6,
  },
  heading: {
    fontFamily: FontFamily.extrabold,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.4,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800' as const,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
  },
  bodyLarge: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500' as const,
  },
  body: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  caption: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  small: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700' as const,
  },
  button: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700' as const,
    textTransform: 'none' as const,
  },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenPadding: 16,
  touchTargetMin: 48,
} as const;

export const Radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 30,
  full: 9999,
} as const;

export const Shadows = {
  // Clean modern surface elevation without heavy bevels
  buttonBevel: 0,
  cardBevel: 0,

  subtle: {
    shadowColor: '#141418',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  medium: {
    shadowColor: '#141418',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 5,
  },
  card: {
    shadowColor: '#141418',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;

let stylesheetFontPatched = false;

function mapWeightToBricolage(weight: unknown): string {
  switch (String(weight || '400')) {
    case '800':
    case '900':
      return FontFamily.extrabold;
    case '700':
    case 'bold':
      return FontFamily.bold;
    case '600':
      return FontFamily.semibold;
    case '500':
      return FontFamily.medium;
    default:
      return FontFamily.regular;
  }
}

if (!stylesheetFontPatched && typeof StyleSheet?.create === 'function') {
  stylesheetFontPatched = true;
  const originalCreate = StyleSheet.create.bind(StyleSheet);
  (StyleSheet as any).create = (stylesObj: Record<string, any>) => {
    if (!stylesObj || typeof stylesObj !== 'object') return originalCreate(stylesObj);
    const enriched: Record<string, any> = {};
    for (const [key, val] of Object.entries(stylesObj)) {
      if (
        val &&
        typeof val === 'object' &&
        !val.fontFamily &&
        (val.fontSize !== undefined || val.fontWeight !== undefined)
      ) {
        enriched[key] = {
          ...val,
          fontFamily: mapWeightToBricolage(val.fontWeight),
        };
      } else {
        enriched[key] = val;
      }
    }
    return originalCreate(enriched);
  };
}
