const tseslint = require("@typescript-eslint/eslint-plugin");
const tsParser = require("@typescript-eslint/parser");
const angular = require("@angular-eslint/eslint-plugin");
const angularTemplate = require("@angular-eslint/eslint-plugin-template");
const angularTemplateParser = require("@angular-eslint/template-parser");

module.exports = [
  {
    ignores: ["dist/**/*", "node_modules/**/*"],
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: ["./tsconfig.json"],
        createDefaultProgram: true,
      },
    },
    plugins: {
      "@typescript-eslint": tseslint,
      "@angular-eslint": angular,
      "@angular-eslint/template": angularTemplate,
    },
    processor: "@angular-eslint/template/extract-inline-html",
    rules: {
      ...tseslint.configs["flat/recommended"].at(-1).rules,
      "@angular-eslint/prefer-standalone": "off",
    },
  },
  {
    files: ["**/*.html"],
    languageOptions: {
      parser: angularTemplateParser,
    },
    plugins: {
      "@angular-eslint/template": angularTemplate,
    },
    rules: {
      ...Object.fromEntries(
        [
          "banana-in-box",
          "button-has-type",
          "elements-content",
          "label-has-associated-control",
          "no-distracting-elements",
          "no-duplicate-attributes",
          "no-positive-tabindex",
        ].map((rule) => [`@angular-eslint/template/${rule}`, "error"]),
      ),
    },
  },
];
