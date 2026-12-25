import typography from '@tailwindcss/typography';
import defaultColors from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';

const { red, blue, green, amber, purple } = defaultColors;
const scales = {
  // Primary palette - Museum brand colors (Sophisticated Navy)
  primary: {
    50: '#f4f6fb',
    100: '#e8ecf7',
    200: '#d1d9ef',
    300: '#b9c6e7',
    400: '#8ba1d7',
    500: '#5d7bc7',
    600: '#546fb3',
    700: '#465c95',
    800: '#384a77',
    900: '#2e3c61',
  },
  // Secondary accent - Gold/warm tones (Elegant Amber)
  accent: {
    50: '#fffbf2',
    100: '#fef3d9',
    200: '#fde4a3',
    300: '#fbd46d',
    400: '#f9c537',
    500: '#f7b500',
    600: '#e5a700',
    700: '#8f6900',
    800: '#765600',
    900: '#4d3800',
  },
  // Neutral palette - Refined Stone
  neutral: {
    50: '#fafaf9',
    100: '#f5f5f4',
    200: '#e7e5e4',
    300: '#d6d3d1',
    400: '#a8a29d',
    500: '#78716b',
    600: '#57534e',
    700: '#44403c',
    800: '#292524',
    900: '#1c1917',
  },
  red, blue, green, amber, purple,
};

// High contrast is a black page with light text, so every scale runs from dark to light.
// The museum's colors have their own steps; the others are used the other way round.
const highContrast = {
  primary: {
    50: '#0f172a', 100: '#172542', 200: '#1e3a6e', 300: '#3c64aa', 400: '#60a5fa',
    500: '#60a5fa', 600: '#82b9ff', 700: '#a0cbff', 800: '#bfdbfe', 900: '#dbeafe',
  },
  accent: {
    50: '#1a1400', 100: '#332600', 200: '#665000', 300: '#b38f00', 400: '#ffe07a',
    500: '#ffd447', 600: '#ffd447', 700: '#ffd447', 800: '#ffe07a', 900: '#fff0bd',
  },
  neutral: {
    50: '#121212', 100: '#1e1e1e', 200: '#2d2d2d', 300: '#3c3c3c', 400: '#d6d6d6',
    500: '#e6e6e6', 600: '#ffffff', 700: '#ffffff', 800: '#ffffff', 900: '#ffffff',
  },
};
const steps = Object.keys(scales.neutral);
const reversed = scale => Object.fromEntries(steps.map((step, index) => [step, scale[steps[steps.length - 1 - index]]]));

const channels = hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16)).join(' ');
const variables = pick => Object.fromEntries(Object.keys(scales).flatMap(name =>
  steps.map(step => [`--${name}-${step}`, channels(pick(name)[step])])));
const perStep = value => Object.fromEntries(Object.keys(scales).map(name =>
  [name, Object.fromEntries(steps.map(step => [step, value(`--${name}-${step}`, Number(step))]))]));

const normalColors = {
  ...variables(name => scales[name]),
  '--surface': '255 255 255',
  '--on-primary': '255 255 255',
  // Unset, so that borders and shadows use their own values.
  '--line': 'initial',
  '--outline': 'initial',
};
const highContrastColors = {
  ...variables(name => highContrast[name] ?? reversed(scales[name])),
  '--surface': '0 0 0',
  '--on-primary': '0 0 0',
  '--line': '255 255 255',
  '--outline': '0 0 0 2px #fff',
  'color-scheme': 'dark',
};
const shadow = size => `var(--outline, ${size})`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Cormorant Garamond Variable', 'Georgia', 'serif'],
        sans: ['Lexend Variable', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: perStep(variable => `rgb(var(${variable}) / <alpha-value>)`),
      backgroundColor: { white: 'rgb(var(--surface) / <alpha-value>)' },
      gradientColorStops: { white: 'rgb(var(--surface) / <alpha-value>)' },
      textColor: { 'on-primary': 'rgb(var(--on-primary) / <alpha-value>)' },
      // Light lines would disappear on black.
      borderColor: {
        DEFAULT: 'rgb(var(--line, 229 231 235) / <alpha-value>)',
        ...perStep((variable, step) => step <= 400
          ? `rgb(var(--line, var(${variable})) / <alpha-value>)`
          : `rgb(var(${variable}) / <alpha-value>)`),
      },
      boxShadow: {
        sm: shadow('0 1px 2px 0 rgb(0 0 0 / 0.05)'),
        md: shadow('0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'),
        lg: shadow('0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)'),
        xl: shadow('0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)'),
        '2xl': shadow('0 25px 50px -12px rgb(0 0 0 / 0.25)'),
      },
      spacing: {
        'section-lg': '4rem',
      },
      fontSize: {
        // Typography scale
        'display-lg': ['3rem', { lineHeight: '3.5rem', letterSpacing: '-0.02em' }],
        'display': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.01em' }],
        'heading-xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.01em' }],
        'heading-lg': ['1.5rem', { lineHeight: '1.75rem' }],
        'heading': ['1.25rem', { lineHeight: '1.5rem' }],
        'heading-sm': ['1.125rem', { lineHeight: '1.35rem' }],
        'body-lg': ['1.0625rem', { lineHeight: '1.5rem' }],
        'body': ['1rem', { lineHeight: '1.5rem' }],
        'body-sm': ['0.9375rem', { lineHeight: '1.4rem' }],
        'caption': ['0.875rem', { lineHeight: '1.35rem' }],
        'caption-sm': ['0.8125rem', { lineHeight: '1.25rem' }],
      },
      borderRadius: {
        'sm': '0.375rem',
        'DEFAULT': '0.5rem',
        'md': '0.75rem',
        'lg': '1rem',
        'xl': '1.5rem',
      },
    },
  },
  plugins: [
    typography,
    plugin(({ addBase }) => addBase({
      ':root': normalColors,
      '[data-contrast-mode="high"]': highContrastColors,
      // Paper is always black on white, and light text needs a surface that stays dark.
      '.paper, .on-dark': { ...normalColors, 'color-scheme': 'normal' },
    })),
  ],
};
