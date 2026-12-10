import { Box, Typography, useTheme } from '@mui/material';

/**
 * ROA brand lockup for the shell.
 *
 * The mark is the official Primary Badge, served from /public as the exact
 * SVGs shipped in the brand guidelines (same files the roa-dashboard uses).
 * It is never recolored, stretched, or filtered: light and dark themes swap
 * between the two official variants, which is what the guidelines require.
 *
 * The product name sits beside the badge in UI type, clearly separate, so it
 * never reads as part of the logo. Replace the /public SVGs to change the
 * artwork; nothing here knows how the mark is drawn.
 */
export default function BrandMark({ size = 34, label = 'PDI', caption = 'Shop Manager', centered = false }) {
  const isDark = useTheme().palette.mode === 'dark';
  return (
    <Box
      role="img"
      aria-label={label ? `ROA Off-Road ${label}` : 'ROA Off-Road'}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        ...(centered && { flexDirection: 'column', gap: 1.25 }),
      }}
    >
      <Box
        component="img"
        src={isDark ? '/roa-badge-white.svg' : '/roa-badge-black.svg'}
        alt=""
        aria-hidden="true"
        sx={{ height: size, width: 'auto', display: 'block', flexShrink: 0 }}
      />
      {label && (
        <Box sx={centered ? { textAlign: 'center' } : undefined}>
          <Typography sx={{ fontWeight: 700, fontSize: size >= 40 ? 17 : 14.5, lineHeight: 1.15, color: 'text.primary' }}>
            {label}
          </Typography>
          {caption && (
            <Typography sx={{
              fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase',
              color: 'text.secondary', lineHeight: 1.3,
            }}>
              {caption}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
