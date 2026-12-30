import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: path.dirname(fileURLToPath(import.meta.url)) });

const MAX_LINES = 200;
const COLORS = 'white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const foreignStyle = `/(^|[\\s:])(bg|text|border(-[trblsexy])?|divide|ring|outline|from|via|to|fill|stroke|accent|placeholder|decoration)-((${COLORS})(-|\\/|\\s|$)|\\[#)/`;
const message = 'Use a design token from tailwind.config.ts, so that a new theme reaches every page.';

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  ...compat.extends('next/core-web-vitals'),
  { files: ['src/**/*.tsx'], rules: { 'max-lines': ['error', MAX_LINES] } },
  { files: ['src/**/*.ts'], rules: { 'max-lines': ['error', { max: MAX_LINES, skipComments: true, skipBlankLines: true }] } },
  {
    files: ['src/**/*.tsx', 'src/components/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', { selector: `Literal[value=${foreignStyle}]`, message }, { selector: `TemplateElement[value.raw=${foreignStyle}]`, message }]
    }
  }
];

export default config;
