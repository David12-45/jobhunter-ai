/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        hh: {
          red: '#d6001c',
          dark: '#141414',
          blue: '#0052cc',
        }
      }
    },
  },
  plugins: [],
}
