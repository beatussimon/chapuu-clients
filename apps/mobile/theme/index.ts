export const colors = {
  // Brand - Editorial Monochrome (Option 5)
  primary: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#000000', // Stark Jet Black
    600: '#18181b',
    700: '#27272a',
    800: '#3f3f46',
    900: '#52525b',
    white: '#ffffff',
  },

  // Subtle Champagne / Bronze Accent (Loyalty Gold Tier & Ratings)
  champagne: {
    300: '#E8D5B5',
    400: '#D4AF37',
    500: '#C5A880',
    600: '#B08D57',
  },
  
  // Backgrounds - Warm Dark Mode
  dark: {
    900: '#121212', // Warm obsidian
    950: '#0a0a0a', // Deep black
    card: '#161616',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
  },

  // Backgrounds - Crisp Light Mode
  light: {
    bg: '#ffffff',
    surface: '#faf8f5',
    card: '#ffffff',
    cardBorder: 'rgba(0, 0, 0, 0.08)',
  },

  // Inverted Contrast Hero Cards (Signature Mockup Pattern)
  heroCard: {
    darkHeroBg: '#FAF6F0', // Cream hero card on dark screen
    darkHeroText: '#181614',
    lightHeroBg: '#181614', // Charcoal hero card on light screen
    lightHeroText: '#FAF6F0',
  },
  
  // Text
  text: {
    primary: '#ffffff',
    secondary: '#a1a1aa',
    tertiary: '#71717a',
    darkPrimary: '#09090b',
    darkSecondary: '#71717a',
    darkTertiary: '#a1a1aa',
  },
  
  // Food-Specific Standards & States
  veg: '#10b981', // Crisp Emerald for Veg
  nonVeg: '#ef4444', // Crisp Red for Non-Veg
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  
  // UI Elements
  border: 'rgba(255, 255, 255, 0.08)',
  surface: 'rgba(255, 255, 255, 0.04)',
  surfaceHighlight: 'rgba(255, 255, 255, 0.08)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
};

export const typography = {
  fontFamily: {
    regular: 'System',
    bold: 'System',
    black: 'System',
  },
  sizes: {
    xs: 10,
    sm: 12,
    base: 14,
    lg: 16,
    xl: 18,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  }
};

export const borderRadius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  pill: 9999,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
  },
  pillButton: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  }
};

export const theme = {
  colors,
  spacing,
  typography,
  borderRadius,
  shadows,
};

export default theme;
