import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, TextField, Button,
  MenuItem, Select, FormControl, InputLabel, FormHelperText,
  Stack, Alert, CircularProgress, Divider, Chip, Checkbox, useTheme,
} from '@mui/material';
import ArrowBackIcon   from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useAuth }     from '../../contexts/AuthContext';
import { useTechnicians } from '../../hooks/useActiveUsers';
import { isRONumberUnique, createPDI } from '../../services/pdi';
import { fetchTemplateItems }          from '../../services/template';
import { getMfrChipSx }                from '../../utils/manufacturers';
import { MONO_FONT }                   from '../../theme';

const MANUFACTURERS = [
  { value: 'PAUSE', label: 'PAUSE', desc: 'Pause Trailers' },
  { value: 'MDC',   label: 'MDC',   desc: 'MDC Trailers' },
];

export default function NewPDI() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { technicians, loading: techLoading } = useTechnicians();
  const isDark = useTheme().palette.mode === 'dark';

  const [roNumber,     setRONumber]     = useState('');
  const [manufacturer, setManufacturer] = useState('');
  // Selection order is kept: the first tech picked is the primary tech.
  const [assignedTechs, setAssignedTechs] = useState([]);
  const [errors,       setErrors]       = useState({});
  const [roChecking,   setROChecking]   = useState(false);
  const [roValid,      setROValid]      = useState(null); // null | true | false
  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState('');
  // { mfr, items } — fetched when a manufacturer is picked; feeds the
  // summary panel AND createPDI, so submit costs no second fetch.
  const [template,     setTemplate]     = useState(null);

  // Debounced RO# uniqueness check. All state updates happen inside the
  // timer callback (react-hooks/set-state-in-effect).
  useEffect(() => {
    const ro = roNumber.trim();
    const timer = setTimeout(async () => {
      if (!ro) {
        setROValid(null);
        setROChecking(false);
        return;
      }
      setROChecking(true);
      setROValid(null);
      const unique = await isRONumberUnique(ro);
      setROValid(unique);
      setROChecking(false);
    }, ro ? 500 : 0);
    return () => clearTimeout(timer);
  }, [roNumber]);

  // Load the chosen manufacturer's template for the summary panel. A stale
  // template (different mfr) is simply ignored at render time, so no sync
  // clearing is needed here.
  useEffect(() => {
    if (!manufacturer) return undefined;
    let cancelled = false;
    fetchTemplateItems(manufacturer)
      .then((items) => { if (!cancelled) setTemplate({ mfr: manufacturer, items }); })
      .catch(() => { if (!cancelled) setTemplate({ mfr: manufacturer, items: [] }); });
    return () => { cancelled = true; };
  }, [manufacturer]);

  const activeTemplate = template?.mfr === manufacturer ? template : null;

  const templateSummary = (() => {
    if (!activeTemplate?.items) return null;
    const byCategory = new Map();
    let accessories = 0;
    for (const item of activeTemplate.items) {
      if (item.isAccessory) { accessories++; continue; }
      byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
    }
    return {
      total: activeTemplate.items.length - accessories,
      accessories,
      categories: [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    };
  })();

  function validate() {
    const e = {};
    if (!roNumber.trim())  e.roNumber     = 'Repair Order number is required.';
    if (roValid === false) e.roNumber     = 'This RO number already exists.';
    if (!manufacturer)     e.manufacturer = 'Select a manufacturer.';
    if (!assignedTechs.length) e.assignedTo = 'Assign at least one technician.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      const items = activeTemplate?.items?.length
        ? activeTemplate.items
        : await fetchTemplateItems(manufacturer);
      const techs = assignedTechs.map((uid) => {
        const t = technicians.find((x) => x.id === uid);
        return { id: uid, name: t?.displayName ?? '' };
      });
      const pdiId = await createPDI(
        {
          repairOrderNumber: roNumber.trim(),
          manufacturer,
          techs,
          createdBy: user.uid,
        },
        items,
      );
      navigate(`/pdi/${pdiId}`);
    } catch (err) {
      setSubmitError(err.message || 'Failed to create PDI. Please try again.');
      setSubmitting(false);
    }
  }

  const roHelperText = () => {
    if (roChecking) return 'Checking…';
    if (roValid === true)  return 'RO number is available.';
    if (roValid === false) return 'This RO number already exists.';
    return errors.roNumber || '';
  };

  return (
    <Box sx={{ maxWidth: { xs: 560, md: manufacturer ? 920 : 560 }, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/')}
          sx={{ color: 'text.secondary' }}
        >
          Back
        </Button>
      </Stack>

      <Typography variant="h5" fontWeight={700} mb={0.5}>
        Create New PDI
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Enter the Repair Order number and assign one or more technicians to begin.
      </Typography>

      {submitError && (
        <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>
      )}

      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: manufacturer ? 'minmax(0, 560px) minmax(240px, 1fr)' : '1fr' },
        gap: 2.5,
        alignItems: 'start',
      }}>
      <Card>
        <CardContent sx={{ p: 3 }}>
          <form onSubmit={handleSubmit} noValidate>
            <Stack spacing={3}>

              {/* RO Number */}
              <TextField
                label="Repair Order Number"
                placeholder="e.g. RO-12345"
                value={roNumber}
                onChange={(e) => setRONumber(e.target.value)}
                error={!!errors.roNumber || roValid === false}
                helperText={roHelperText()}
                InputProps={{
                  endAdornment: roChecking ? (
                    <CircularProgress size={16} />
                  ) : roValid === true ? (
                    <CheckCircleIcon color="success" fontSize="small" />
                  ) : null,
                }}
                fullWidth
                required
                inputProps={{ style: { textTransform: 'uppercase' } }}
              />

              {/* Manufacturer */}
              <FormControl fullWidth required error={!!errors.manufacturer}>
                <InputLabel>Manufacturer</InputLabel>
                <Select
                  value={manufacturer}
                  label="Manufacturer"
                  onChange={(e) => setManufacturer(e.target.value)}
                >
                  {MANUFACTURERS.map((m) => (
                    <MenuItem key={m.value} value={m.value}>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Chip
                          label={m.label}
                          size="small"
                          sx={{ fontWeight: 600, ...getMfrChipSx(m.value, isDark) }}
                        />
                        <Typography variant="body2">{m.desc}</Typography>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
                {errors.manufacturer && (
                  <FormHelperText>{errors.manufacturer}</FormHelperText>
                )}
              </FormControl>

              <Divider />

              {/* Technicians — multi-select so two techs can share one PDI.
                  MUI appends newly picked values, so the first tech chosen
                  stays first and becomes the primary tech. */}
              <FormControl fullWidth required error={!!errors.assignedTo}>
                <InputLabel>Assign Technicians</InputLabel>
                <Select
                  multiple
                  value={assignedTechs}
                  label="Assign Technicians"
                  onChange={(e) => setAssignedTechs(e.target.value)}
                  disabled={techLoading}
                  renderValue={(ids) => ids
                    .map((id) => technicians.find((t) => t.id === id)?.displayName ?? '')
                    .filter(Boolean)
                    .join(' + ')}
                >
                  {technicians.length === 0 && !techLoading && (
                    <MenuItem disabled>No active technicians</MenuItem>
                  )}
                  {technicians.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      <Checkbox checked={assignedTechs.includes(t.id)} size="small" sx={{ py: 0, pl: 0 }} />
                      {t.displayName}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>
                  {errors.assignedTo || 'Pick one or more. The first selected is the primary technician.'}
                </FormHelperText>
              </FormControl>

              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={submitting || roChecking || roValid === false}
              >
                {submitting ? (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress size={18} color="inherit" />
                    <span>Creating PDI…</span>
                  </Stack>
                ) : 'Create PDI'}
              </Button>

            </Stack>
          </form>
        </CardContent>
      </Card>

      {/* What this PDI will contain — visible once a manufacturer is picked,
          so the writer knows what they're stamping before they create it. */}
      {manufacturer && (
        <Card sx={{ display: { xs: 'none', md: 'block' } }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} mb={1}>
              {manufacturer} checklist
            </Typography>
            {!templateSummary ? (
              <CircularProgress size={18} sx={{ my: 2 }} />
            ) : (
              <>
                <Stack spacing={0.5} mb={1.5}>
                  {templateSummary.categories.map(([cat, count]) => (
                    <Stack key={cat} direction="row" justifyContent="space-between" alignItems="baseline">
                      <Typography variant="body2" color="text.secondary">{cat}</Typography>
                      <Typography sx={{ fontFamily: MONO_FONT, fontSize: 13 }}>{count}</Typography>
                    </Stack>
                  ))}
                </Stack>
                <Divider sx={{ mb: 1 }} />
                <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                  <Typography variant="body2" fontWeight={600}>Items</Typography>
                  <Typography sx={{ fontFamily: MONO_FONT, fontSize: 14, fontWeight: 600 }}>
                    {templateSummary.total}
                  </Typography>
                </Stack>
                {templateSummary.accessories > 0 && (
                  <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                    <Typography variant="body2" color="text.secondary">Accessories</Typography>
                    <Typography sx={{ fontFamily: MONO_FONT, fontSize: 13 }}>
                      {templateSummary.accessories}
                    </Typography>
                  </Stack>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
      </Box>
    </Box>
  );
}
