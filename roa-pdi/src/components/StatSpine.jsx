import { Box, Typography } from '@mui/material';
import { MONO_FONT } from '../theme';

/**
 * One hairline row of mono numbers — the shared replacement for rows of
 * identical KPI cards (see PRODUCT.md, "Structure over chrome").
 *
 * cells: [{ value, label, color?, onClick?, active? }]
 *   color   — palette path for the number (e.g. 'error.main')
 *   onClick — makes the cell interactive (e.g. applies a matching filter)
 *   active  — highlights the number in the accent when its filter is on
 */
export default function StatSpine({ cells, sx }) {
  return (
    <Box sx={{
      display: 'flex', flexWrap: 'wrap',
      borderTop: '1px solid', borderBottom: '1px solid', borderColor: 'divider',
      ...sx,
    }}>
      {cells.map((c, i) => (
        <Box
          key={c.label}
          onClick={c.onClick}
          sx={{
            display: 'flex', alignItems: 'baseline', gap: 1,
            py: 1.25,
            pr: { xs: 2, sm: 2.75 }, mr: { xs: 2, sm: 2.75 },
            borderRight: { xs: 'none', md: i < cells.length - 1 ? '1px solid' : 'none' },
            borderColor: { md: 'divider' },
            ...(c.onClick && {
              cursor: 'pointer',
              '&:hover .stat-value': { color: 'primary.main' },
            }),
          }}
        >
          <Typography className="stat-value" sx={{
            fontFamily: MONO_FONT, fontSize: 19, fontWeight: 600, lineHeight: 1,
            color: c.active ? 'primary.main' : (c.color ?? 'text.primary'),
          }}>
            {c.value}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 12.5 }}>
            {c.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
