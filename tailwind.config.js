/** @type {import('tailwindcss').Config} */
const colors = require('tailwindcss/colors');

module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: 'var(--color-surface, #f8f9fb)',
        'on-background': 'var(--color-on-background, #191c1e)',
        'on-surface': 'var(--color-on-surface, #191c1e)',
        'on-surface-variant': 'var(--color-on-surface-variant, #444655)',
        'outline-variant': 'var(--color-outline-variant, #c5c5d7)',
        'surface-container': 'var(--color-surface-container, #edeef0)',
        'surface-container-lowest': 'var(--color-surface-container-lowest, #ffffff)',
        'surface-container-low': 'var(--color-surface-container-low, #f3f4f6)',
        'surface-container-high': 'var(--color-surface-container-high, #e7e8ea)',
        'surface-container-highest': 'var(--color-surface-container-highest, #e1e2e4)',
        primary: 'var(--color-primary, #2f4adb)',
        'primary-container': 'var(--color-primary-container, #4c66f5)',
        secondary: 'var(--color-secondary, #5f5e5f)',
        tertiary: 'var(--color-tertiary, #006388)',
        'status-success': 'var(--color-status-success, #10B981)',
        'status-error': 'var(--color-status-error, #EF4444)',
        'status-warning': 'var(--color-status-warning, #F59E0B)',
        'status-info': 'var(--color-status-info, #5770FF)',
        // Public site (Logiqon) palette — see docs/design-system.md
        // LogiQ palette (from logiqon.com.au): electric violet #8110FF, purple #943CED, blue #5770FF,
        // cyan #33E7F5, sky #8BD3FF, on near-black.
        ink: { DEFAULT: '#0B0A12', 950: '#060509', 900: '#0B0A12', 800: '#15131F', 700: '#211D30', 600: '#302945' },
        brand: { 50: '#F7F1FF', 100: '#EEE2FE', 200: '#DCC2FC', 300: '#C394FA', 400: '#A964F5', 500: '#943CED', 600: '#8110FF', 700: '#6B0DD6', 800: '#550BAA', 900: '#491D74', 950: '#2A1142' },
        sky: { DEFAULT: '#8BD3FF' },
        signal: { 50: '#EBFEFF', 100: '#CDFBFE', 200: '#A0F5FC', 300: '#6EEFF9', 400: '#33E7F5', 500: '#0CCBDD', 600: '#09A3B4', 700: '#0C8090', 800: '#106674', 900: '#125561', 950: '#053841' },
        ember: colors.orange,
      },
      fontFamily: {
        display: ['Space Grotesk', 'Hanken Grotesk', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        heading: ['var(--ff-heading)', 'var(--ff-body)', 'system-ui', 'sans-serif'],
        text: ['var(--ff-body)', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-14px)' } },
        'grid-flow': { from: { backgroundPosition: '0 0' }, to: { backgroundPosition: '0 64px' } },
      },
      animation: {
        marquee: 'marquee var(--marquee-duration, 40s) linear infinite',
        float: 'float 6s ease-in-out infinite',
        'grid-flow': 'grid-flow 3s linear infinite',
      },
    },
  },
  plugins: [],
};
