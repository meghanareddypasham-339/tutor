/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'klh-red': '#B80019',
        'klh-maroon': '#7A0010',
        'klh-navy': '#14213D',
        'blush-pink': '#FCE7F3',
        'soft-lavender': '#E9D5FF',
        'warm-cream': '#FFF8ED',
        'mint-green': '#D1FAE5',
        peach: '#FFDDD2',
        'dark-plum': '#31243E',
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['"Nunito"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      boxShadow: {
        cute: '0 10px 30px -10px rgba(49, 36, 62, 0.12)',
        'cute-lg': '0 18px 45px -16px rgba(49, 36, 62, 0.16)',
        'glow-red': '0 10px 25px -8px rgba(184, 0, 25, 0.35)',
        'glow-lav': '0 10px 25px -8px rgba(168, 85, 247, 0.30)',
      },
    },
  },
  plugins: [],
};
