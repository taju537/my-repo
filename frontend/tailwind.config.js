export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF8F6',
          100: '#E8F3F1',
          200: '#C4E4DF',
          300: '#92CEC6',
          400: '#49B5AA',
          500: '#199A8E',
          600: '#148277',
          700: '#116961',
          800: '#0F524C',
        },
        heroPurple: {
          500: '#5B4CE6',
          600: '#4B3DC9',
          100: '#E5E0FF',
        },
        ink: {
          900: '#101623',
          700: '#334155',
          500: '#64748B',
          400: '#94A3B8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(16, 22, 35, 0.04)',
        card: '0 4px 20px rgba(16, 22, 35, 0.05)',
        float: '0 10px 30px rgba(25, 154, 142, 0.14)',
      },
    },
  },
  plugins: [],
};
