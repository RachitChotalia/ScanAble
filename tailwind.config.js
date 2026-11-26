/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F9F8F6',
          100: '#F2F0E9',
          200: '#E6E4DD',
          300: '#D5D1C5',
          400: '#BDB6A6',
          500: '#998F7A',
          600: '#756A54',
          700: '#5C5241',
          800: '#473E31',
          900: '#2B2927',
          cyan: '#3A606E',
          navy: '#1A1918',
          midnight: '#0A0909',
        },
        accent: {
          terracotta: '#D35230',
          slate: '#3A606E',
          olive: '#6B705C',
          sand: '#E3DBCB',
        },
        wcag: {
          critical: '#D35230',
          serious: '#E07A5F',
          moderate: '#F2CC8F',
          minor: '#81B29A',
          pass: '#3D405B',
          manual: '#3A606E',
        }
      },
      fontFamily: {
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Epilogue"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'glow-terracotta': '0 0 25px -5px rgba(211, 82, 48, 0.25)',
        'glow-slate': '0 0 25px -5px rgba(58, 96, 110, 0.35)',
        'card-soft': '0 8px 30px -4px rgba(43, 41, 39, 0.05)',
        'card-hover': '0 20px 40px -8px rgba(43, 41, 39, 0.1)',
      },
      backgroundImage: {
        'grid-pattern': "linear-gradient(to right, rgba(43, 41, 39, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(43, 41, 39, 0.04) 1px, transparent 1px)",
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      backgroundSize: {
        'grid-sm': '24px 24px',
        'grid-md': '48px 48px',
      },
    },
  },
  plugins: [],
};
