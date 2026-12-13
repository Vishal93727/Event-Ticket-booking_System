/** TicketNest palette: deep teal (brand), warm amber (accent) on a sand background. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        nest: { 50: '#effaf8', 100: '#d5f2ee', 200: '#aee5de', 300: '#7bd1c8', 400: '#48b6ac', 500: '#2a9a92', 600: '#207b77', 700: '#1e6361', 800: '#1d4f4f', 900: '#1c4343' },
        sand: { 50: '#fcfbf8', 100: '#f7f4ee', 200: '#ece7dc' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: { card: '0 1px 2px rgb(28 67 67 / 0.06), 0 8px 24px -12px rgb(28 67 67 / 0.18)' },
    },
  },
  plugins: [],
};
