export default {
  content: ['./index.html', './src/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans Variable', 'Inter Variable', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card-soft': '0 2px 12px -4px rgba(5, 150, 105, 0.06), 0 1px 3px rgba(15, 23, 42, 0.03)',
        'card-hover': '0 10px 26px -8px rgba(5, 150, 105, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.04)',
        'pill-btn': '0 4px 14px -2px rgba(5, 150, 105, 0.35)',
        xs: '0 1px 2px rgba(15, 23, 42, 0.05)',
      },
      backdropBlur: { xs: '2px' },
    },
  },
};
