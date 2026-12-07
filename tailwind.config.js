/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'bounce-in': 'bounceIn 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'confetti-fall': 'confettiFall 3s ease-in forwards',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        bounceIn: {
          '0%': { opacity: '0', transform: 'scale(0.3)' },
          '50%': { opacity: '1', transform: 'scale(1.05)' },
          '70%': { transform: 'scale(0.9)' },
          '100%': { transform: 'scale(1)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(124, 58, 237, 0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(124, 58, 237, 0.7)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
      fontFamily: {
        display: ['"Yatra One"', 'Mukta', 'system-ui', 'sans-serif'],
        sans: ['Mukta', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Baithak palette. Names kept (crimson/stone/mustard) so components don't need renaming:
        // crimson = rani pink (primary action), stone = kajal-indigo neutrals, mustard = marigold.
        crimson: {
          50: '#fdf0f5', 100: '#fbdbe7', 200: '#f7b5cd', 300: '#f080a9',
          400: '#e74d86', 500: '#dc2a6c', 600: '#c2185b', 700: '#a3124b',
          800: '#7f0e3b', 900: '#5c0a2b',
        },
        stone: {
          50: '#f7f6fc', 100: '#eeecf7', 200: '#dfdcee', 300: '#c6c2dc',
          400: '#9d98bb', 500: '#726d96', 600: '#544f78', 700: '#3d3963',
          800: '#28254f', 900: '#1a1740', 950: '#110f2e',
        },
        mustard: {
          50: '#fff8e6', 100: '#feecbf', 200: '#fcdb8a', 300: '#f9c955',
          400: '#f5b52e', 500: '#f2a516', 600: '#d4880b', 700: '#a8680a',
          800: '#7a4b0a', 900: '#4d2f06',
        },
        neel: { 400: '#5b67c4', 500: '#3a479e', 600: '#23307a', 700: '#1b2563', 800: '#141c4c' },
        mor:  { 400: '#2fa3a1', 500: '#14908e', 600: '#0e7c7b', 700: '#0a6362' },
      },
    },
  },
  plugins: [],
};
