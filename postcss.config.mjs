// 第96便: 院内の古いAndroidタブレット（更新されていないChrome）でも崩れないように、
// Tailwind v4 が出す新しいCSS（@layer・oklch色・範囲指定の @media・入れ子・color-mix）を、古いブラウザでも読める形に変換する。
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    "postcss-preset-env": {
      browsers: "chrome >= 80, android >= 80, safari >= 14, ios_saf >= 14, firefox >= 90, edge >= 90",
      stage: 2,
      features: {
        "cascade-layers": true,
        "oklab-function": { preserve: true },
        "color-mix-function": { preserve: true },
        "media-query-ranges": true,
        "nesting-rules": true,
        "custom-properties": false,
      },
    },
  },
};

export default config;
