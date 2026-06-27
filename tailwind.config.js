/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Toss Design System palette
        toss: {
          blue: '#3182F6',
          blueHover: '#1B64DA',
          blueLight: '#E8F3FF',
          red: '#F04452',
          redLight: '#FFF0F0',
          green: '#00C896',
        },
        gray: {
          900: '#191F28',
          800: '#333D4B',
          700: '#4E5968',
          600: '#6B7684',
          500: '#8B95A1',
          400: '#B0B8C1',
          300: '#D1D6DB',
          200: '#E5E8EB',
          100: '#F2F4F6',
          50: '#F9FAFB',
        },
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        toss: '16px',
        tossLg: '20px',
        tossXl: '24px',
      },
      boxShadow: {
        toss: '0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04)',
        tossHover: '0 2px 8px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.08)',
      },
      maxWidth: {
        page: '1080px',
      },
    },
  },
  plugins: [],
};
