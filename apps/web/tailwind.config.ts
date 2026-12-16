import type { Config } from 'tailwindcss';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { church } = require('@churchos/church-config');

// The church's own palette (packages/church-config): NEXT_PUBLIC_CHURCH_ID
// picks it at build time. Carlisle's is the original navy, brass and forest.
const t = church.theme;
// "9 19 46" from "#09132E": for shading over photos with rgb(var(--shade) / .85).
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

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
        paper: t.paper,
        // 2026 redesign palette — ivory base with deep navy, forest green and
        // brass accents. brass-dark is the only gold that passes contrast as
        // text on ivory; brass-light is for text on navy.
        ivory: { DEFAULT: t.ivory, line: t.ivoryLine },
        midnight: { DEFAULT: t.midnight, deep: t.midnightDeep, ink: t.midnightInk },
        forest: t.forest,
        brass: { DEFAULT: t.brass, light: t.brassLight, dark: t.brassDark },
        ink: {
          DEFAULT: t.ink,
          soft: t.inkSoft,
          faint: t.inkFaint,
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
        accent: ['var(--font-accent)'],
        brand: ['var(--font-brand)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [
    // The church's darkest colours as CSS variables, for photo shading and
    // soft shadows that need transparency.
    ({ addBase }: { addBase: (base: Record<string, Record<string, string>>) => void }) =>
      addBase({ ':root': { '--shade': rgb(t.midnightInk), '--midnight-rgb': rgb(t.midnight) } }),
  ],
};

export default config;
