import type { Config } from 'tailwindcss';

const palette = { white: '#ffffff', black: '#000000', forest: '#1f3d2b', cream: '#e8dcc4', violet: '#8b5cf6' };
const neutral = { 50: palette.white, 100: palette.white, 200: palette.cream, 300: palette.cream, 400: palette.cream, 500: palette.cream, 600: palette.forest, 700: palette.forest, 800: palette.forest, 900: palette.black, 950: palette.black };
const accent = { 50: palette.cream, 100: palette.cream, 200: palette.cream, 300: palette.violet, 400: palette.violet, 500: palette.violet, 600: palette.violet, 700: palette.forest, 800: palette.forest, 900: palette.black, 950: palette.black };

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    colors: {
      transparent: 'transparent', current: 'currentColor', inherit: 'inherit',
      white: palette.white, black: palette.black,
      zinc: neutral, gray: neutral, slate: neutral, neutral,
      emerald: accent, teal: accent, cyan: accent, blue: accent, purple: accent, violet: accent,
      green: accent, amber: accent, yellow: accent, orange: accent, red: accent, pink: accent, indigo: accent,
    },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
};

export default config;
