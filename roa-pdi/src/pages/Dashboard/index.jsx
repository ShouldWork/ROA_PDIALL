import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Card, CardActionArea, CardContent,
  Chip, TextField, InputAdornment, Skeleton, Alert, Stack, useTheme,
  Badge, Popover,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import AddIcon        from '@mui/icons-material/Add';
import SearchIcon     from '@mui/icons-material/Search';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PersonIcon     from '@mui/icons-material/Person';
import FilterListIcon from '@mui/icons-material/FilterList';
import { useTranslation } from 'react-i18next';
import { usePDIList }  from '../../hooks/usePDIList';
import { useAuth }     from '../../contexts/AuthContext';
import { STATUS_CONFIG, passRateColor } from '../../utils/pdiStatus';
import { formatDate }  from '../../utils/time';
import { getMfrChipSx } from '../../utils/manufacturers';
import { techNamesDisplay } from '../../utils/assignment';
import { DISPLAY_FONT, MONO_FONT } from '../../theme';
import StatSpine from '../../components/StatSpine';
import useSlashFocus from '../../hooks/useSlashFocus';
import { FADE_RISE } from '../../theme';

const STATUS_FILTERS = [
  { value: 'all',                labelKey: 'dashboard.filters.all' },
  { value: 'not_started',        labelKey: 'status.not_started' },
  { value: 'in_progress',        labelKey: 'status.in_progress' },
  { value: 'paused',             labelKey: 'status.paused' },
  { value: 'completed',          labelKey: 'status.completed' },
  { value: 'unable_to_complete', labelKey: 'dashboard.filters.unable' },
];

// Manufacturer names are proper nouns; only "All" translates.
const MFR_FILTERS = [
  { value: 'all',   labelKey: 'dashboard.filters.all' },
  { value: 'PAUSE', label: 'PAUSE' },
  { value: 'MDC',   label: 'MDC' },
];

// The queue is grouped by state (Bay Board direction): what's being worked
// right now, what's waiting, what's finished. Grouping is the structure, so
// status needs no reading to find.
const QUEUE_GROUPS = [
  { key: 'active',   labelKey: 'dashboard.groups.inTheBay', statuses: ['in_progress', 'paused'] },
  { key: 'waiting',  labelKey: 'dashboard.groups.waiting',  statuses: ['not_started'] },
  { key: 'finished', labelKey: 'dashboard.groups.finished', statuses: ['completed', 'unable_to_complete'] },
];

/**
 * Honest split progress: pass in green, fail in red, the unevaluated
 * remainder stays neutral track. Two numbers beat one percent for the
 * service writer: how far along, and is anything failing.
 */
function PDIProgress({ summary: s, isDark }) {
  const { t } = useTranslation();
  if (!s || s.total === 0) return null;
  const pass      = s.pass ?? 0;
  const fail      = s.fail ?? 0;
  const evaluated = pass + fail + (s.not_applicable ?? 0);
  const passRate  = evaluated > 0 ? Math.round((pass / evaluated) * 100) : 0;
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" mb={0.5}>
        <Typography variant="caption" sx={{ fontFamily: MONO_FONT, fontSize: 11.5 }} color="text.secondary">
          {t('dashboard.evaluated', { evaluated, total: s.total })}
        </Typography>
        {evaluated > 0 && (
          <Typography variant="caption" sx={{ fontFamily: MONO_FONT, fontSize: 11.5, fontWeight: 600, color: passRateColor(passRate, isDark) }}>
            {fail > 0 ? `${t('dashboard.failCount', { count: fail })} · ` : ''}{t('dashboard.passRate', { rate: passRate })}
          </Typography>
        )}
      </Stack>
      <Box sx={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', bgcolor: 'divider' }}>
        {pass > 0 && <Box sx={{ width: `${(pass / s.total) * 100}%`, bgcolor: 'success.main' }} />}
        {fail > 0 && <Box sx={{ width: `${(fail / s.total) * 100}%`, bgcolor: 'error.main' }} />}
      </Box>
    </Box>
  );
}

function GroupHeader({ label, count }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.5} sx={{ mt: 3, mb: 1.25, '&:first-of-type': { mt: 0 } }}>
      <Typography sx={{
        fontFamily: DISPLAY_FONT, fontWeight: 600, fontSize: 15,
        letterSpacing: 1.2, textTransform: 'uppercase', color: 'text.secondary',
      }}>
        {label}
      </Typography>
      <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, color: 'text.disabled' }}>
        {count}
      </Typography>
      <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
    </Stack>
  );
}

// Palette slot that tints a card toward its status. not_started stays plain
// paper: nothing has happened yet, so nothing should be colored.
const STATUS_TINT = {
  in_progress:        'primary',
  paused:             'paused',
  completed:          'success',
  unable_to_complete: 'error',
};

function PDICard({ pdi, onClick, isDark }) {
  const { t } = useTranslation();
  const theme   = useTheme();
  const cfg     = STATUS_CONFIG[pdi.status] ?? STATUS_CONFIG.not_started;
  const started = pdi.status !== 'not_started';
  const statusKey = STATUS_CONFIG[pdi.status] ? pdi.status : 'not_started';

  const tintSlot  = STATUS_TINT[pdi.status];
  const tintColor = tintSlot ? theme.palette[tintSlot].main : null;

  return (
    <Card sx={{
      height: '100%',
      // Subtle status wash: enough to sort the wall of cards by color at a
      // glance, never enough to fight the text or the status chip.
      ...(tintColor && {
        bgcolor: alpha(tintColor, isDark ? 0.09 : 0.05),
        borderColor: alpha(tintColor, isDark ? 0.38 : 0.28),
      }),
    }}>
      <CardActionArea onClick={onClick} sx={{ height: '100%', alignItems: 'stretch' }}>
        <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.75}>
            <Stack direction="row" alignItems="baseline" gap={1.25}>
              <Typography sx={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 24, lineHeight: 1 }}>
                {pdi.repairOrderNumber}
              </Typography>
              <Chip
                label={pdi.manufacturer}
                size="small"
                sx={{ fontWeight: 600, fontSize: 11, height: 20, ...getMfrChipSx(pdi.manufacturer, isDark) }}
              />
            </Stack>
            <Chip
              label={t(`status.${statusKey}`)}
              size="small"
              color={cfg.chipColor}
              variant={pdi.status === 'not_started' ? 'outlined' : 'filled'}
              sx={{ fontWeight: 600, fontSize: 11.5 }}
            />
          </Stack>

          <Stack direction="row" spacing={2} mb={started ? 1.5 : 0}>
            {techNamesDisplay(pdi) && (
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <PersonIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary">
                  {techNamesDisplay(pdi)}
                </Typography>
              </Stack>
            )}
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <AccessTimeIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary">
                {formatDate(pdi.createdAt)}
              </Typography>
            </Stack>
          </Stack>

          {/* Progress — only once the inspection has actually started */}
          {started && <PDIProgress summary={pdi.progressSummary} isDark={isDark} />}
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

export default function Dashboard() {
  const { isAdmin, isServiceWriter } = useAuth();
  const { pdis, loading, error } = usePDIList();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isDark   = useTheme().palette.mode === 'dark';

  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [mfrFilter,    setMfrFilter]    = useState('all');
  const [filterAnchor, setFilterAnchor] = useState(null);

  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (mfrFilter !== 'all' ? 1 : 0);

  const canCreate = isAdmin || isServiceWriter;

  const filtered = useMemo(() => {
    return pdis.filter((p) => {
      if (search && !p.repairOrderNumber?.toLowerCase().includes(search.toLowerCase())) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (mfrFilter    !== 'all' && p.manufacturer !== mfrFilter) return false;
      return true;
    });
  }, [pdis, search, statusFilter, mfrFilter]);

  const groups = useMemo(
    () => QUEUE_GROUPS
      .map((g) => ({ ...g, pdis: filtered.filter((p) => g.statuses.includes(p.status)) }))
      .filter((g) => g.pdis.length > 0),
    [filtered],
  );

  // Stat counts. Fails is the number a shop leader actually scans for:
  // total failed items across every listed PDI.
  const stats = useMemo(() => ({
    total:      pdis.length,
    inProgress: pdis.filter((p) => p.status === 'in_progress').length,
    paused:     pdis.filter((p) => p.status === 'paused').length,
    completed:  pdis.filter((p) => p.status === 'completed').length,
    fails:      pdis.reduce((sum, p) => sum + (p.progressSummary?.fail ?? 0), 0),
  }), [pdis]);

  const searchRef = useSlashFocus();

  // Clicking a stat applies the matching status filter (clicking it again,
  // or clicking total, clears it).
  const statFilter = (value) => () =>
    setStatusFilter((cur) => (cur === value ? 'all' : value));

  const spineCells = [
    { value: stats.total,      label: t('dashboard.stats.total'),      onClick: () => setStatusFilter('all') },
    { value: stats.inProgress, label: t('dashboard.stats.inProgress'), onClick: statFilter('in_progress'), active: statusFilter === 'in_progress' },
    { value: stats.paused,     label: t('dashboard.stats.paused'),     onClick: statFilter('paused'),      active: statusFilter === 'paused' },
    { value: stats.completed,  label: t('dashboard.stats.completed'),  onClick: statFilter('completed'),   active: statusFilter === 'completed' },
    { value: stats.fails,      label: t('dashboard.stats.fails'),      color: stats.fails > 0 ? 'error.main' : 'text.disabled' },
  ];

  return (
    <Box>
      {/* Page header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2.5}>
        <Box>
          <Typography variant="h5">{t('dashboard.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {canCreate ? t('dashboard.allInspections') : t('dashboard.yourAssigned')}
          </Typography>
        </Box>
        {canCreate && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/pdi/new')}
            size="large"
          >
            {t('nav.newPdi')}
          </Button>
        )}
      </Stack>

      {/* Stat spine — admin/SW only */}
      {canCreate && <StatSpine cells={spineCells} sx={{ mb: 3 }} />}

      {/* Search + a single Filters dropdown (the chip rows live inside it) */}
      <Stack direction="row" gap={1} sx={{ mb: 2.5 }}>
        <TextField
          fullWidth
          size="small"
          placeholder={t('dashboard.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          inputRef={searchRef}
          inputProps={{ 'aria-label': t('dashboard.searchAria') }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ maxWidth: 420 }}
        />
        <Badge badgeContent={activeFilterCount} color="primary">
          <Button
            variant="outlined"
            size="small"
            startIcon={<FilterListIcon />}
            onClick={(e) => setFilterAnchor(e.currentTarget)}
            sx={{ minHeight: 40, px: 2, borderColor: 'divider', color: 'text.primary', whiteSpace: 'nowrap' }}
          >
            {t('dashboard.filters.button')}
          </Button>
        </Badge>
      </Stack>

      <Popover
        open={Boolean(filterAnchor)}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 2, width: 340, maxWidth: 'calc(100vw - 32px)' } } }}
      >
        <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', color: 'text.secondary', mb: 0.75 }}>
          {t('dashboard.filters.status')}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 2 }}>
          {STATUS_FILTERS.map((f) => (
            <Chip
              key={f.value}
              label={t(f.labelKey)}
              size="small"
              clickable
              variant={statusFilter === f.value ? 'filled' : 'outlined'}
              color={statusFilter === f.value ? 'primary' : 'default'}
              onClick={() => setStatusFilter(f.value)}
            />
          ))}
        </Box>

        <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', color: 'text.secondary', mb: 0.75 }}>
          {t('dashboard.filters.manufacturer')}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
          {MFR_FILTERS.map((f) => (
            <Chip
              key={f.value}
              label={f.labelKey ? t(f.labelKey) : f.label}
              size="small"
              clickable
              variant={mfrFilter === f.value ? 'filled' : 'outlined'}
              color={mfrFilter === f.value ? 'primary' : 'default'}
              onClick={() => setMfrFilter(f.value)}
            />
          ))}
        </Box>

        {activeFilterCount > 0 && (
          <Button
            size="small"
            onClick={() => { setStatusFilter('all'); setMfrFilter('all'); }}
            sx={{ mt: 2, color: 'text.secondary' }}
          >
            {t('common.clear')}
          </Button>
        )}
      </Popover>

      {/* Error state */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {t('dashboard.loadError')}
        </Alert>
      )}

      {/* Loading skeletons */}
      {loading && (
        <Box>
          {[1, 2, 3].map((n) => (
            <Card key={n} sx={{ mb: 1.25 }}>
              <CardContent>
                <Skeleton width="40%" height={24} />
                <Skeleton width="60%" height={16} sx={{ mt: 0.5 }} />
                <Skeleton width="100%" height={8} sx={{ mt: 1.5, borderRadius: 2 }} />
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      {/* Queue, grouped by state */}
      {!loading && filtered.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="body2" color="text.secondary">
              {pdis.length === 0
                ? canCreate
                  ? t('dashboard.emptyCreate')
                  : t('dashboard.emptyAssigned')
                : t('dashboard.emptyFiltered')}
            </Typography>
          </CardContent>
        </Card>
      )}

      {!loading && (
      <Box key={`queue-${statusFilter}-${mfrFilter}`} sx={FADE_RISE}>
      {groups.map((g) => (
        <Box key={g.key}>
          <GroupHeader label={t(g.labelKey)} count={g.pdis.length} />
          <Box sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(auto-fill, minmax(340px, 1fr))' },
            gap: 1.5,
            mb: 0.5,
          }}>
            {g.pdis.map((pdi) => (
              <PDICard
                key={pdi.id}
                pdi={pdi}
                isDark={isDark}
                onClick={() => navigate(`/pdi/${pdi.id}`)}
              />
            ))}
          </Box>
        </Box>
      ))}
      </Box>
      )}
    </Box>
  );
}
