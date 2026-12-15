import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'wa-bg-deep': '#0b141a',
        'wa-bg-sidebar': '#111b21',
        'wa-header': '#202c33',
        'wa-nav-rail': '#202c33',
        'wa-bubble-out': '#005c4b',
        'wa-bubble-in': '#202c33',
        'wa-read-blue': '#53bdeb',
        'wa-green': '#00a884',
        'wa-green-hover': '#06cf9c',
        'wa-input-bg': '#2a3942',
        'wa-search-bg': '#202c33',
        'wa-text-primary': '#e9edef',
        'wa-text-secondary': '#8696a0',
        'wa-border': '#222e35',
        'wa-active-chat': '#2a3942',
      },
    },
  },
  plugins: [],
};

export default config;
