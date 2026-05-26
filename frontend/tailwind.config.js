/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        dark: {
          bg: "#212021",
          sidebar: "#181818",
          card: "#303131",
          border: "#565869",
          input: "#303131",
          "user-msg": "#343541",
          "bot-msg": "#444654",
        },
        accent: {
          green: "#10a37f",
          "green-hover": "#0d8c6d",
        },
        text: {
          primary: "#ececf1",
          secondary: "#9a9b9f",
          muted: "#6e6e80",
        },
      },
    },
  },
  plugins: [],
};
