/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--md-${name}) / <alpha-value>)`;
const tone = (name) => ({ bg: token(`tone-${name}-bg`), fg: token(`tone-${name}-fg`) });

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', 'html[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Roboto', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--md-shadow-card)',
      },
      colors: {
        primary: token('primary'),
        'on-primary': token('on-primary'),
        background: token('background'),
        surface: token('surface'),
        'on-surface': token('on-surface'),
        'on-surface-variant': token('on-surface-variant'),
        outline: token('outline'),
        'outline-variant': token('outline-variant'),
        line: token('line'),
        hover: token('hover'),
        subtle: token('subtle'),
        accent: token('accent'),
        sidebar: token('sidebar'),
        'on-sidebar': token('on-sidebar'),
        'sidebar-label': token('sidebar-label'),
        'sidebar-active': token('sidebar-active'),
        'on-sidebar-active': token('on-sidebar-active'),
        'sidebar-warning': token('sidebar-warning'),
        'sidebar-danger': token('sidebar-danger'),
        danger: token('danger'),
        'on-danger': token('on-danger'),
        warning: token('warning'),
        'on-warning': token('on-warning'),
        scrim: token('scrim'),
        paper: token('paper'),
        'on-paper': token('on-paper'),
        'paper-link': token('paper-link'),
        tone: {
          blue: tone('blue'),
          plum: tone('plum'),
          teal: tone('teal'),
          gold: tone('gold'),
          amber: tone('amber'),
          coral: tone('coral'),
          green: tone('green'),
          brand: tone('brand'),
        },
      },
    },
  },
  plugins: [],
};
