/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Màu thương hiệu (thiết kế redesign). DEFAULT đậm hơn #1d9e75 cũ để chữ trắng trên nút đạt tương phản 4.5:1.
        brand: {
          DEFAULT: '#15805F',
          strong: '#0E6B4E',
          soft: '#E7F4EF',
          line: '#A6D8C5',
        },
      },
    },
  },
  plugins: [],
};
