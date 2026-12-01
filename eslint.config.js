import { houseStyle, restrictedSyntax } from "./vendor/house-style/eslint.config.js";

const web = "apps/web/src";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web,
    tailwind: { css: "apps/web/src/styles.css" },
    server: "apps/api/src",
    scripts: ["assets", "apps/cli", "scripts"],
    console: ["scenes/build.ts", "apps/api/src/server.ts"],
    defaultExports: ["scenes/src/*.ts"],
    ignores: ["assets-src/**", "apps/api/.data/**"],
    typed: {
      project: ["packages/*/tsconfig.json", "apps/*/tsconfig.json", "scenes/tsconfig.json", "tsconfig.tests.json"],
    },
  }),
  {
    name: "solstice/web-restricted-syntax",
    files: [`${web}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...restrictedSyntax,
        {
          selector: "JSXOpeningElement[name.name='button']:not(:has(JSXAttribute[name.name='type']))",
          message: "A <button> inside a form submits it: give it a type.",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "Injected HTML needs a reason: only markup this repo builds itself, and a disable that says so.",
        },
        {
          selector: "JSXAttribute[name.name='autoFocus']",
          message: "autoFocus moves focus on mount: only a modal's first control, with a disable that says why.",
        },
      ],
    },
  },
  {
    name: "solstice/bake-page-globals",
    files: ["assets/bake/impostor.js"],
    languageOptions: {
      globals: { document: "readonly", location: "readonly", requestAnimationFrame: "readonly", window: "readonly" },
    },
  },
  {
    name: "solstice/plan-tools-compiler-rules-warn",
    files: [`${web}/ui/plan/use*Tool*.tsx`],
    rules: {
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
];
