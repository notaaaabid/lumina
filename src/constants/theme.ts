// ============================================================================
// LUMINA DESIGN SYSTEM TOKENS
// "Learn at your own pace."
// ============================================================================

export const Colors = {
  // Brand Primary
  primary: '#58CC02',
  primaryDark: '#46A302',
  primaryLight: '#E5F9D3',

  // Accent Colors
  blue: '#1CB0F6',
  blueDark: '#0E88C7',
  blueLight: '#DDF4FE',

  yellow: '#FFC800',
  yellowDark: '#E5B200',
  yellowLight: '#FFF8D9',

  orange: '#FF9600',
  orangeDark: '#D97D00',
  orangeLight: '#FFF0D9',

  red: '#FF4B4B',
  redDark: '#EA2B2B',
  redLight: '#FFECEC',

  purple: '#CE82FF',
  purpleDark: '#A555E0',
  purpleLight: '#F7EDFF',

  teal: '#00BFA6',
  tealDark: '#009783',
  tealLight: '#E0F8F5',

  // Neutral Colors
  background: '#F7F7F7',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  cardBorder: '#E5E5E5',
  cardBevel: '#E0E0E0',

  textPrimary: '#3C3C3C',
  textSecondary: '#777777',
  textMuted: '#AFAFAF',
  textInverse: '#FFFFFF',

  border: '#E5E5E5',
  borderDark: '#CECECE',
  divider: '#EBEBEB',

  // States
  success: '#58CC02',
  successLight: '#E5F9D3',
  warning: '#FFC800',
  warningLight: '#FFF8D9',
  error: '#FF4B4B',
  errorLight: '#FFECEC',
  info: '#1CB0F6',
  infoLight: '#DDF4FE',

  // High contrast mode overrides
  highContrast: {
    background: '#FFFFFF',
    textPrimary: '#000000',
    textSecondary: '#333333',
    border: '#000000',
    primary: '#2E7D32',
  },
} as const;

export const SubjectTheme = {
  math: {
    name: 'Mathematics',
    primary: Colors.blue,
    dark: Colors.blueDark,
    light: Colors.blueLight,
    icon: 'calculator',
  },
  english: {
    name: 'English',
    primary: Colors.purple,
    dark: Colors.purpleDark,
    light: Colors.purpleLight,
    icon: 'book-open',
  },
  general: {
    name: 'General Knowledge',
    primary: Colors.yellow,
    dark: Colors.yellowDark,
    light: Colors.yellowLight,
    icon: 'compass',
  },
  lifeskills: {
    name: 'Life Skills',
    primary: Colors.orange,
    dark: Colors.orangeDark,
    light: Colors.orangeLight,
    icon: 'heart',
  },
  ai: {
    name: 'AI Companion',
    primary: Colors.teal,
    dark: Colors.tealDark,
    light: Colors.tealLight,
    icon: 'sparkles',
  },
} as const;

export const Typography = {
  // Rounded, highly legible font sizes & weights
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  heading: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  title: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700' as const,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  bodyLarge: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '400' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  small: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
  button: {
    fontSize: 16,
    lineHeight: 22,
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
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 9999,
} as const;

export const Shadows = {
  // 3D tactile button bottom edge
  buttonBevel: 4,
  cardBevel: 3,

  subtle: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
} as const;
