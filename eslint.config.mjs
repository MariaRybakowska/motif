import { defineConfig, globalIgnores } from "eslint/config";
import eslintNext from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...eslintNext,
  globalIgnores([".next/**", "out/**", "node_modules/**"]),
]);
