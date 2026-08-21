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
          50: '#F0F7FF',
          100: '#E0EFFF',
          200: '#B9DDFF',
          300: '#7CC2FF',
          400: '#36A2FF',
          500: '#0066FF',
          600: '#0052D4',
          700: '#0040C1',
          800: '#003399',
          900: '#0A192F',
          cyan: '#00C2FF',
          navy: '#0B132B',
          midnight: '#070D1E',
        },
        wcag: {
          critical: '#EF4444',
          serious: '#F97316',
          moderate: '#F59E0B',
          minor: '#3B82F6',
          pass: '#10B981',
          manual: '#8B5CF6',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'glow-blue': '0 0 25px -5px rgba(0, 102, 255, 0.25)',
        'glow-cyan': '0 0 25px -5px rgba(0, 194, 255, 0.3)',
        'card-soft': '0 4px 20px -2px rgba(11, 19, 43, 0.05)',
        'card-hover': '0 12px 30px -4px rgba(11, 19, 43, 0.08)',
      },
      backgroundImage: {
        'grid-pattern': "radial-gradient(circle, rgba(0, 102, 255, 0.12) 1px, transparent 1px)",
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      backgroundSize: {
        'grid-sm': '24px 24px',
        'grid-md': '32px 32px',
      },
    },
  },
  plugins: [],
};
