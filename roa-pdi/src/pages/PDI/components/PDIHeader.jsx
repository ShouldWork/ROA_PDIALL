import { useState, useEffect } from 'react';
import {
  Box, Typography, Chip, Stack, LinearProgress, Button, IconButton,
  Menu, MenuItem, Divider, CircularProgress, useTheme,
} from '@mui/material';
import TimerIcon      from '@mui/icons-material/Timer';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PersonIcon        from '@mui/icons-material/Person';
import EditOutlinedIcon  from '@mui/icons-material/EditOutlined';
import { techNamesDisplay } from '../../../utils/assignment';
import {
  STATUS_CONFIG, TRANSITION_LABELS, getProgressStats, passRateColor,
} from '../../../utils/pdiStatus';
import { computeElapsed, formatElapsed } from '../../../utils/time';
import { getMfrChipSx } from '../../../utils/manufacturers';
import { DISPLAY_FONT, MONO_FONT } from '../../../theme';
import { useTranslation } from 'react-i18next';

export default function PDIHeader({ pdi, items, transitions = [], onTransition, transitioning, canDelete, onDelete, onEditTechs }) {
  const { t } = useTranslation();
  const [anchorEl,  setAnchorEl]  = useState(null);
  const [, setTick] = useState(0);

  // Live timer — derive elapsed on each render (so it updates immediately when
  // the PDI changes) and force a re-render every second while in_progress. The
  // interval only bumps a tick counter; no state is set in the effect body.
  useEffect(() => {
    if (pdi?.status !== 'in_progress') return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [pdi?.status]);

  const elapsed = computeElapsed(pdi);

  const theme       = useTheme();
  const isDark      = theme.palette.mode === 'dark';
  const cfg         = STATUS_CONFIG[pdi?.status] ?? STATUS_CONFIG.not_started;
  const statusKey   = STATUS_CONFIG[pdi?.status] ? pdi.status : 'not_started';
  const stats       = getProgressStats(items);

  // From unable_to_complete, moving to in_progress is a reopen, not a fresh start.
  const transitionLabel = (s) =>
    pdi?.status === 'unable_to_complete' && s === 'in_progress'
      ? t('transition.reopen')
      : t(`transition.${s}`, TRANSITION_LABELS[s]);

  const handleTransition = (newStatus) => {
    setAnchorEl(null);
    onTransition(newStatus, elapsed);
  };

  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        p: { xs: 2, sm: 2.5 },
        mb: 2,
      }}
    >
      {/* Top row: RO# + manufacturer + status */}
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
        mb={1.5}
      >
        <Box>
          <Typography sx={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 30, lineHeight: 1 }}>
            {pdi?.repairOrderNumber}
          </Typography>
          <Stack direction="row" spacing={0.75} mt={0.5} flexWrap="wrap">
            <Chip
              label={pdi?.manufacturer}
              size="small"
              sx={{ fontWeight: 600, fontSize: 11, ...getMfrChipSx(pdi?.manufacturer, isDark) }}
            />
            <Chip
              label={t(`status.${statusKey}`)}
              size="small"
              color={cfg.chipColor}
              sx={{ fontWeight: 500 }}
            />
          </Stack>
          {/* Assigned technicians — admins/SWs get an edit pencil so a
              second tech can be added to a PDI already in the bay. */}
          {(techNamesDisplay(pdi) || onEditTechs) && (
            <Stack direction="row" alignItems="center" spacing={0.5} mt={0.75}>
              <PersonIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary">
                {techNamesDisplay(pdi)}
              </Typography>
              {onEditTechs && (
                <IconButton
                  size="small"
                  onClick={onEditTechs}
                  aria-label={t('detail.editTechnicians')}
                  sx={{ p: 0.25, color: 'text.secondary' }}
                >
                  <EditOutlinedIcon sx={{ fontSize: 15 }} />
                </IconButton>
              )}
            </Stack>
          )}
        </Box>

        {/* Pass rate + timer — the headline numbers, no report needed */}
        <Stack direction="row" alignItems="center" spacing={1.5}>
          {stats.evaluated > 0 && (
            <Typography sx={{
              fontFamily: MONO_FONT, fontSize: 19, fontWeight: 600,
              color: passRateColor(stats.passRate, isDark),
            }}>
              {stats.passRate}%
            </Typography>
          )}
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <TimerIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            <Typography variant="h6" fontWeight={600} sx={{ fontFamily: MONO_FONT }} color="text.secondary">
              {formatElapsed(elapsed)}
            </Typography>
          </Stack>
        </Stack>
      </Stack>

      {/* Progress bar */}
      <Box mb={1.5}>
        <Stack direction="row" justifyContent="space-between" mb={0.5}>
          <Typography variant="caption" color="text.secondary">
            {t('detail.itemsEvaluated', { evaluated: stats.evaluated, total: stats.total })}
          </Typography>
          <Stack direction="row" spacing={1.5}>
            <Typography variant="caption" fontWeight={600} color="success.main">
              {t('detail.passCount', { count: stats.passed })}
            </Typography>
            <Typography variant="caption" fontWeight={600} color="error.main">
              {t('detail.failCount', { count: stats.failed })}
            </Typography>
          </Stack>
        </Stack>
        <LinearProgress
          variant="determinate"
          value={stats.progressPct}
          sx={{ borderRadius: 3 }}
          color={stats.failed > 0 ? 'warning' : 'primary'}
        />
      </Box>

      {/* Action row — status transitions and, for admins, delete */}
      {(transitions.length > 0 || canDelete) && (
        <>
          <Divider sx={{ mb: 1.5 }} />
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            {transitions.length > 0 && (
              <Button
                variant="outlined"
                size="small"
                endIcon={transitioning ? <CircularProgress size={14} /> : <ExpandMoreIcon />}
                onClick={(e) => setAnchorEl(e.currentTarget)}
                disabled={transitioning}
              >
                {t('detail.changeStatus')}
              </Button>
            )}
            {canDelete && (
              <Button
                variant="text"
                size="small"
                color="error"
                startIcon={<DeleteOutlineIcon />}
                onClick={onDelete}
                disabled={transitioning}
                sx={{ ml: 'auto' }}
              >
                {t('detail.deletePdi')}
              </Button>
            )}
          </Stack>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
          >
            {transitions.map((s) => (
              <MenuItem key={s} onClick={() => handleTransition(s)}>
                <Chip
                  label={t(`status.${s}`)}
                  size="small"
                  color={STATUS_CONFIG[s]?.chipColor}
                  sx={{ mr: 1, fontWeight: 500 }}
                />
                {transitionLabel(s)}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </Box>
  );
}
