/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      backdropBlur: {
        xs: '2px',
      },
      colors: {
        panel: 'rgba(255, 255, 255, 0.03)',
        panelBorder: 'rgba(255, 255, 255, 0.08)',
        accent: {
          blue: '#3b82f6',
          purple: '#8b5cf6',
          pink: '#ec4899',
          green: '#10b981'
        }
      }
    },
  },
  plugins: [],
}
