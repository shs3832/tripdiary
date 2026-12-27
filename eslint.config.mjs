import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

function restrictLayers(files, layers, packages = [],
  message = "Keep dependencies pointing from routes to core and from core to views and data.",
) {
  return {
    files,
    rules: {
      "no-restricted-imports": ["error", {
        paths: packages,
        patterns: [{
          regex: `(^|/)(${layers.join("|")})(/|$)`,
          message,
        }],
      }],
    },
  };
}

export default defineConfig(
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  tseslint.configs.recommended,
  nextPlugin.configs["core-web-vitals"],
  reactHooks.configs.flat.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/features/*/data/**"],
    rules: {
      "no-restricted-globals": ["error", { name: "fetch", message: "Keep HTTP requests in feature data modules." }],
    },
  },
  restrictLayers(["src/components/**/*.{ts,tsx}"], ["app", "features"], [],
    "Shared components cannot import app routes or feature modules."),
  restrictLayers(["src/app/**/*.{ts,tsx}"], ["data", "presentation"], ["@tanstack/react-query", "zustand"]),
  restrictLayers(["src/features/*/presentation/**/*.{ts,tsx}"], ["app", "core", "data"],
    ["@tanstack/react-query", "zustand", "next/navigation"]),
  restrictLayers(["src/features/*/data/**/*.{ts,tsx}"], ["app", "core", "presentation"], ["zustand", "next/navigation"]),
  restrictLayers(["src/features/*/core/**/*.{ts,tsx}"], ["app"]),
  restrictLayers(["src/features/*/*.{ts,tsx}", "src/types/**/*.ts"], ["app", "core", "data", "presentation"],
    ["@tanstack/react-query", "zustand"]),
);
