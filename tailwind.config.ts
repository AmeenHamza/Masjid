import type { Config } from 'tailwindcss';

/** The values are in src/app/globals.css, once for light and once for dark. */
const color = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

/**
 * The design tokens. Only these colours, text sizes, corners, shadows and
 * movements exist; the lint rule in eslint.config.mjs refuses all others.
 */
const config: Config = {
  darkMode: ['class'],
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}', './src/features/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      page: color('page'),
      surface: color('surface'),
      sunken: color('sunken'),
      ink: color('ink'),
      soft: color('soft'),
      line: { DEFAULT: color('line'), strong: color('line-strong') },
      brand: { DEFAULT: color('brand'), deep: color('brand-deep'), tint: color('brand-tint') },
      /** Text on brand, danger and other full colours. */
      'on-brand': color('on-brand'),
      info: { DEFAULT: color('info'), tint: color('info-tint') },
      warn: { DEFAULT: color('warn'), tint: color('warn-tint') },
      danger: { DEFAULT: color('danger'), deep: color('danger-deep'), tint: color('danger-tint') },
      /** Areas that stay dark in both themes. */
      night: color('night'),
      'on-night': color('on-night'),
      scrim: 'rgb(var(--night) / 0.72)',
      /** The footer and its carved edge. */
      deep: color('deep'),
      /** Money that was spent. */
      spent: color('spent'),
      /** Only the active prayer, in Urdu. */
      gold: color('gold'),
      /** Change with the prayer period, see src/app/scenes.css. */
      scene: 'rgb(var(--sky-ink))',
      wall: 'rgb(var(--sky-wall))'
    },
    fontFamily: { sans: ['var(--font-text)'] },
    borderRadius: { none: '0', control: 'var(--radius-control)', panel: 'var(--radius-panel)', full: '9999px' },
    boxShadow: { none: 'none', raised: 'var(--shadow-raised)' },
    extend: {
      fontSize: {
        sm: ['0.9375rem', { lineHeight: 'var(--leading)' }],
        base: ['1.0625rem', { lineHeight: 'var(--leading)' }],
        lg: ['1.25rem', { lineHeight: 'var(--leading)' }],
        display: ['var(--text-display)', { lineHeight: 'var(--leading-display)' }],
        title: ['var(--text-title)', { lineHeight: 'var(--leading-heading)', fontWeight: 'var(--weight-heading)' }],
        heading: ['var(--text-heading)', { lineHeight: 'var(--leading-heading)', fontWeight: 'var(--weight-heading)' }],
        subheading: ['var(--text-subheading)', { lineHeight: 'var(--leading-heading)', fontWeight: 'var(--weight-heading)' }]
      },
      transitionDuration: { quick: '150ms', scene: '900ms' },
      transitionTimingFunction: { settle: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      keyframes: {
        rise: { from: { opacity: '0', translate: '0 60px' } },
        fade: { from: { opacity: '0' } }
      },
      animation: { rise: 'rise 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)', fade: 'fade 0.2s ease-out' }
    }
  },
  plugins: []
};

export default config;
