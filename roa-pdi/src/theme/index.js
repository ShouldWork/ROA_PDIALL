import { createTheme } from '@mui/material/styles';

/**
 * "Trailhead" theme — the shared ROA internal-tools language, adapted for
 * the shop. Warm tinted neutrals carry the surface (never pure white or
 * black), one steel-blue operator accent carries actions and selection, and
 * pass/fail/paused status colors are a separate semantic axis. Flat by
 * default: depth is a tonal step plus a 1px border, not a shadow.
 *
 * Direction approved 2026-08-20 ("A+C mix"): this palette and rail on the
 * desk, with the status-grouped queue and glove-sized technician controls
 * from the Bay Board direction.
 */

// Operator accent — actions, active nav, links, focus. Cool steel blue.
const OPERATOR       = '#3D6B8E';
const OPERATOR_DARK  = '#315876';
const OPERATOR_LIGHT = '#6E94B3';
// Dark-mode equivalents (lighter so they carry on dark ground).
const OPERATOR_ON_DARK       = '#7FA7C9';
const OPERATOR_ON_DARK_STRONG = '#9DBFDA';

// Paused status — a cool slate, deliberately NOT the accent and NOT amber.
// Status is the first thing the eye finds; paused must never read as
// in-progress or as a warning at a glance.
const SLATE      = '#64748B';
const SLATE_DARK = '#94A3B8';

// Warm neutral ramps. Light mode is warm paper; dark mode is the same hue
// family taken down, not an inverted gray.
const L = {
  bg:        '#F7F5F1',
  paper:     '#FDFCFA',
  deep:      '#EFECE6',
  divider:   '#E0DBD1',
  border:    '#CFC9BD',
  ink:       '#262421',
  secondary: '#5F594E',
  disabled:  '#A39D90',
};
const D = {
  bg:        '#191713',
  paper:     '#211E19',
  deep:      '#2A2620',
  divider:   '#35312A',
  border:    '#4A4438',
  ink:       '#ECE8E0',
  secondary: '#A79F91',
  disabled:  '#6E6759',
};

/**
 * Rail / shell colors per mode. The nav follows the theme now (the old
 * always-dark nav went out with the amber palette). AppShell reads these
 * instead of hardcoding.
 */
export function railColors(isDark) {
  const n = isDark ? D : L;
  return {
    bg:        n.deep,
    border:    n.divider,
    text:      n.secondary,
    textActive: n.ink,
    activeBg:  isDark ? '#332F27' : '#E4E0D7',
    accent:    isDark ? OPERATOR_ON_DARK : OPERATOR,
  };
}

/** Display face for RO numbers and section labels; falls back to the sans. */
export const DISPLAY_FONT = '"Rajdhani", "Inter", "Segoe UI", sans-serif';
/** Mono for counts, fractions, and anything that should align in columns. */
export const MONO_FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';

/**
 * Subtle entrance for list containers when a filter, sort, or view change
 * swaps their contents (key the container on the filter state to retrigger).
 * Feedback, not choreography: 180ms, ease-out, opacity + 4px rise only —
 * never layout properties. Honors prefers-reduced-motion.
 */
export const FADE_RISE = {
  '@keyframes roaFadeRise': {
    from: { opacity: 0, transform: 'translateY(4px)' },
    to:   { opacity: 1, transform: 'none' },
  },
  '@media (prefers-reduced-motion: no-preference)': {
    animation: 'roaFadeRise 180ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
};

function components(isDark) {
  const n = isDark ? D : L;
  return {
    MuiButton: {
      defaultProps:   { disableElevation: true },
      styleOverrides: {
        root:      { borderRadius: 6, textTransform: 'none', fontWeight: 600, letterSpacing: 0.1 },
        sizeLarge: { padding: '10px 24px', fontSize: '0.9375rem' },
        sizeSmall: { padding: '4px 12px' },
      },
    },
    MuiCard: {
      defaultProps:   { elevation: 0 },
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow:    'none',
          border:       `1px solid ${n.divider}`,
          backgroundImage: 'none',
          // Status tints (dashboard cards) ease rather than snap when a
          // live listener flips a PDI's state.
          transition: 'background-color 200ms ease-out, border-color 200ms ease-out',
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 999, fontWeight: 500 } },
    },
    MuiPaper: {
      defaultProps:   { elevation: 0 },
      styleOverrides: { root: { borderRadius: 8, backgroundImage: 'none' } },
    },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: 10, border: `1px solid ${n.divider}` } },
    },
    MuiDrawer: {
      styleOverrides: { paper: { borderRadius: 0 } },
    },
    MuiAccordion: {
      defaultProps:   { elevation: 0 },
      styleOverrides: {
        root: {
          borderRadius:    '8px !important',
          backgroundImage: 'none',
          boxShadow:       'none',
          border:          `1px solid ${n.divider}`,
          '&:not(:last-child)': { borderBottom: 0 },
          '&:before':      { display: 'none' },
          '&.Mui-expanded': { margin: 0 },
        },
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root:    { minHeight: 48, '&.Mui-expanded': { minHeight: 48 } },
        content: { '&.Mui-expanded': { margin: '12px 0' } },
      },
    },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: 8 } },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 500, minWidth: 0, letterSpacing: 0.1 },
      },
    },
    MuiLinearProgress: {
      // The track must be neutral. MUI's default track is a lightened shade
      // of the bar color, which at a glance reads as a full bar: a PDI at
      // 0 of 78 looked identical to one at 78 of 78.
      styleOverrides: {
        root: { borderRadius: 3, height: 6, backgroundColor: n.divider },
        bar:  { borderRadius: 3 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: n.border },
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: { paper: { borderRadius: 8 } },
    },
    MuiMenu: {
      styleOverrides: { paper: { borderRadius: 8, border: `1px solid ${n.divider}` } },
    },
    MuiFab: {
      styleOverrides: { root: { borderRadius: 8, boxShadow: 'none' } },
    },
    MuiSkeleton: {
      styleOverrides: { root: { borderRadius: 4 } },
    },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 600, backgroundColor: n.deep, borderColor: n.divider },
        root: { borderColor: n.divider },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        track: { borderRadius: 999 },
        thumb: { borderRadius: 999 },
      },
    },
    MuiBottomNavigation: {
      styleOverrides: { root: { height: 64, backgroundColor: n.paper } },
    },
  };
}

export function buildTheme(mode) {
  const isDark = mode === 'dark';
  const n = isDark ? D : L;
  return createTheme({
    palette: {
      mode,
      primary: isDark
        ? { main: OPERATOR_ON_DARK, dark: OPERATOR_ON_DARK_STRONG, light: OPERATOR_LIGHT, contrastText: D.bg }
        : { main: OPERATOR, dark: OPERATOR_DARK, light: OPERATOR_LIGHT, contrastText: '#F7F5F1' },
      secondary: isDark
        ? { main: '#8FB3D1', dark: '#6E94B3', light: '#B3CCE0', contrastText: D.bg }
        : { main: '#54799A', dark: '#3D6B8E', light: '#7E9DB8', contrastText: '#fff' },
      success:  isDark
        ? { main: '#66B573', dark: '#4E9C5C', light: '#8CCB96', contrastText: '#14210F' }
        : { main: '#3C8A49', dark: '#2F6E3A', light: '#5FAE6B', contrastText: '#fff' },
      error:    isDark
        ? { main: '#DE8580', dark: '#C96560', light: '#EBA5A1', contrastText: '#211311' }
        : { main: '#C25450', dark: '#A83F3B', light: '#D97873', contrastText: '#fff' },
      warning:  isDark
        ? { main: '#CC9A4C', dark: '#B58335', light: '#DBB273', contrastText: '#211B0F' }
        : { main: '#B07A28', dark: '#93641D', light: '#C6974E', contrastText: '#fff' },
      paused: isDark
        ? { main: SLATE_DARK, light: '#CBD5E1', dark: '#64748B', contrastText: '#15181D' }
        : { main: SLATE,      light: '#94A3B8', dark: '#475569', contrastText: '#FFFFFF' },
      background: { default: n.bg, paper: n.paper },
      divider:  n.divider,
      text: {
        primary:   n.ink,
        secondary: n.secondary,
        disabled:  n.disabled,
      },
      action: {
        hover:    isDark ? 'rgba(236,232,224,0.05)' : 'rgba(38,36,33,0.05)',
        selected: isDark ? 'rgba(127,167,201,0.14)' : 'rgba(61,107,142,0.10)',
      },
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
      h4:       { fontWeight: 700, letterSpacing: -0.4 },
      h5:       { fontWeight: 700, letterSpacing: -0.3 },
      h6:       { fontWeight: 700, letterSpacing: -0.2 },
      subtitle1:{ fontWeight: 600 },
      subtitle2:{ fontWeight: 600 },
      button:   { textTransform: 'none', fontWeight: 600 },
    },
    shape: { borderRadius: 6 },
    components: components(isDark),
  });
}

// Default export (dark) used as fallback before context hydrates
export default buildTheme('dark');
