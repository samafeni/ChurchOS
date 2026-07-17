import type { Config } from 'tailwindcss';

// Brand colours per docs/architecture ADR set and ParishSettings.brandColorsJson —
// keep these two sources in sync if the church ever rebrands.
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: '#1A237E',
        green: '#2E7D32',
        red: '#C62828',
        gold: '#F9A825',
      },
    },
  },
  plugins: [],
};

export default config;
