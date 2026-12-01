module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    extend: {
      // Colors and type from the "calebhubbs.com redesign" design canvas (charcoal shade).
      colors: {
        paper: "#1b1b1b",
        ink: "#f2f2f0",
        body: "#d6d6d2",
        muted: "#9b9b96",
        rule: "#2f2f2f",
      },
      fontFamily: {
        display: ["Archivo", "sans-serif"],
        serif: ["Literata", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
