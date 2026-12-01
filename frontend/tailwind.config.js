/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF9',
          100: '#FAF5F0', // Main background
          200: '#F3E9DF',
          300: '#E7D8C8',
        },
        terracotta: {
          50: '#FBF5F2',
          100: '#F4E6E1',
          200: '#E8CFC5',
          300: '#D5AFA1',
          400: '#A66B53',
          500: '#7B4B36', // Primary
          600: '#5C3626', // Hover
          700: '#482A1E',
          800: '#382016',
          900: '#2C1E18', // Deep brown text
        },
        gold: {
          100: '#F6EED8',
          200: '#EDDCB0',
          300: '#DFCA8F',
          400: '#D2B56E',
          500: '#C5A059', // Accent
          600: '#A98441',
        },
        warmGray: {
          50: '#F7F5F3',
          100: '#F0ECE9',
          200: '#E2DBD6',
          300: '#C2B8B1',
          400: '#9E928B',
          500: '#6B5E57', // Text secondary
          600: '#554A44',
          700: '#3D342F',
        }
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Playfair Display', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
