import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
// Native anchors intentionally perform full-page navigation.
export default defineConfig([...nextVitals, ...nextTs, {rules:{'@next/next/no-html-link-for-pages':'off'}}, globalIgnores(['.next/**', 'out/**', 'next-env.d.ts'])]);
