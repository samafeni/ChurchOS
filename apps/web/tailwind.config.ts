import type { Config } from 'tailwindcss';

// Brand colours per docs/architecture and ParishSettings.brandColorsJson —
// the four DEFAULT values are the church's actual brand hexes; the shade
// scales around them are ours, hand-picked (not auto-generated) so buttons,
// hovers, and tinted badge backgrounds all stay usably distinct. Keep the
// DEFAULT values in sync with ParishSettings.brandColorsJson if the church
// ever rebrands — nothing else here should need to change.
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAF8F4',
        ink: {
          DEFAULT: '#181B2E',
          soft: '#4B4F68',
          faint: '#8589A3',
        },
        navy: {
          50: '#EEF0FA',
          100: '#D6DBF2',
          400: '#4655B0',
          DEFAULT: '#1A237E',
          600: '#1A237E',
          700: '#141B63',
          900: '#0B0F3D',
        },
        green: {
          50: '#EAF5EB',
          100: '#CFE9D1',
          DEFAULT: '#2E7D32',
          600: '#2E7D32',
          700: '#245F27',
        },
        red: {
          50: '#FBEAEA',
          100: '#F5CCCC',
          DEFAULT: '#C62828',
          600: '#C62828',
          700: '#9E2020',
        },
        gold: {
          50: '#FEF6E6',
          100: '#FCE7B8',
          DEFAULT: '#F9A825',
          600: '#F9A825',
          700: '#C9860F',
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        sans: ['var(--font-sans)'],
      },
    },
  },
  plugins: [],
};

export default config;
