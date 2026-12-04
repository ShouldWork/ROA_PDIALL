import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Alert,
  CircularProgress, Stack, Skeleton, Chip, Drawer,
  List, ListItem, ListItemButton, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
  Card, Divider, useMediaQuery, useTheme, Collapse, IconButton,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon  from '@mui/icons-material/ArrowBack';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CheckIcon      from '@mui/icons-material/Check';
import { useTranslation } from 'react-i18next';
import { usePDI }    from '../../hooks/usePDI';
import { useAuth }   from '../../contexts/AuthContext';
import {
  startPDI, pausePDI, resumePDI, completePDI,
  markUnableToComplete, deletePDI, reconcileProgressSummary,
} from '../../services/pdi';
import { availableTransitions } from '../../utils/pdiStatus';
import { localizedCategory } from '../../utils/localized';
import { isAssignedTech } from '../../utils/assignment';
import PDIHeader           from './components/PDIHeader';
import AssignTechsDialog   from './components/AssignTechsDialog';
import ItemCard            from './components/ItemCard';
import AccessoryChecklist  from './components/AccessoryChecklist';
import SuggestItemDrawer   from './components/SuggestItemDrawer';
import ReportPanel         from './components/ReportPanel';
import { DISPLAY_FONT, MONO_FONT, FADE_RISE } from '../../theme';

// An item counts as evaluated once it has any recorded result. Accessories
// use null as their untouched state.
const isDone = (result) => result != null && result !== 'untested';

// Result filter for the checklist. Accessories map onto the same buckets:
// present counts as passed, not_present as failed.
function itemMatches(filter, item, isAccessory) {
  const r = item.result;
  switch (filter) {
    case 'untested':       return !isDone(r);
    case 'evaluated':      return isDone(r);
    case 'pass':           return isAccessory ? r === 'present' : r === 'pass';
    case 'fail':           return isAccessory ? r === 'not_present' : r === 'fail';
    case 'not_applicable': return r === 'not_applicable';
    default:               return true;
  }
}

// Sort ranks applied within each section; the section structure itself
// never reorders. Stable, so ties keep checklist order.
function sortRank(mode, item) {
  const r = item.result;
  const failed = r === 'fail' || r === 'not_present';
  if (mode === 'fails')      return failed ? 0 : !isDone(r) ? 1 : r === 'not_applicable' ? 3 : 2;
  if (mode === 'incomplete') return !isDone(r) ? 0 : failed ? 1 : 2;
  return 0;
}

const RESULT_FILTERS = [
  { value: 'all',            labelKey: 'detail.filterAll' },
  { value: 'pass',           labelKey: 'detail.filterPassed' },
  { value: 'fail',           labelKey: 'detail.filterFailed' },
  { value: 'not_applicable', labelKey: 'detail.filterNa' },
  { value: 'untested',       labelKey: 'detail.filterIncomplete' },
  { value: 'evaluated',      labelKey: 'detail.filterCompleted' },
];

const SORT_MODES = [
  { value: 'checklist',  labelKey: 'detail.sortChecklist' },
  { value: 'fails',      labelKey: 'detail.sortFails' },
  { value: 'incomplete', labelKey: 'detail.sortIncomplete' },
];

// Determines if the current user can edit this PDI
function canEdit(pdi, userProfile) {
  if (!pdi || !userProfile) return false;
  if (['completed', 'unable_to_complete'].includes(pdi.status)) return false;
  if (userProfile.role === 'admin' || userProfile.role === 'service_writer') return true;
  return isAssignedTech(pdi, userProfile.uid);
}

// Who can generate/regenerate reports. Unlike editing, this stays available
// after completion — admins, service writers, and any assigned technician.
function canGenerateReports(pdi, userProfile) {
  if (!pdi || !userProfile) return false;
  if (userProfile.role === 'admin' || userProfile.role === 'service_writer') return true;
  return isAssignedTech(pdi, userProfile.uid);
}

export default function PDIDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { t }    = useTranslation();
  const { user, userProfile } = useAuth();
  // Desk mode groups a section's rows into one card; the bay keeps
  // one card per item (matches ItemCard's own breakpoint).
  const dense = useMediaQuery(useTheme().breakpoints.up('md'));

  const { pdi, items, categories, accessories, loading, error } = usePDI(id);

  const [pickerOpen,   setPickerOpen]   = useState(false);
  const [resultFilter, setResultFilter] = useState('all');
  const [sortMode,     setSortMode]     = useState('checklist');
  const [currentKey,   setCurrentKey]   = useState('');
  // Desk section cards can be collapsed to just their header (per session).
  const [collapsedKeys, setCollapsedKeys] = useState(() => new Set());

  function toggleCollapsed(key) {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  const sectionRefs = useRef({});
  const [transitioning,setTransitioning]= useState(false);
  const [transError,   setTransError]   = useState('');
  const [deleteOpen,   setDeleteOpen]   = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [deleteError,  setDeleteError]  = useState('');
  const [techsOpen,    setTechsOpen]    = useState(false);

  const editable    = canEdit(pdi, userProfile);
  const canDelete   = userProfile?.role === 'admin';
  // Only the desk can change who a PDI is assigned to.
  const canManageTechs =
    userProfile?.role === 'admin' || userProfile?.role === 'service_writer';
  const transitions = availableTransitions(pdi?.status, userProfile?.role);

  // Self-heal drifted progress counters (see reconcileProgressSummary).
  // Only users the rules let write the PDI doc attempt it; failures are
  // silently ignored (the next eligible visitor repairs it).
  useEffect(() => {
    if (!pdi || items.length === 0) return;
    const mayWrite =
      userProfile?.role === 'admin' ||
      userProfile?.role === 'service_writer' ||
      isAssignedTech(pdi, userProfile?.uid);
    if (!mayWrite) return;
    reconcileProgressSummary(pdi.id ?? id, items, pdi.progressSummary).catch(() => {});
  }, [pdi, items, userProfile, id]);

  // One continuous checklist: categories are structure, not navigation. Each
  // section carries its own progress so the jump menu can show it, and the
  // "remaining" filter narrows every section to unfinished items.
  const sections = useMemo(() => {
    const prepare = (items, isAccessories) => {
      let list = resultFilter === 'all'
        ? items
        : items.filter((i) => itemMatches(resultFilter, i, isAccessories));
      if (sortMode !== 'checklist') {
        list = list
          .map((item, idx) => ({ item, idx }))
          .sort((a, b) => (sortRank(sortMode, a.item) - sortRank(sortMode, b.item)) || (a.idx - b.idx))
          .map((x) => x.item);
      }
      return list;
    };
    const out = categories.map((c) => ({
      key:   c.name,
      name:  localizedCategory(c.name, c.items[0]),
      done:  c.items.filter((i) => isDone(i.result)).length,
      fails: c.items.filter((i) => i.result === 'fail').length,
      total: c.items.length,
      items: prepare(c.items, false),
      isAccessories: false,
    }));
    if (accessories.length) {
      out.push({
        key:   'Accessories',
        name:  t('accessories.title'),
        done:  accessories.filter((a) => a.result != null).length,
        fails: accessories.filter((a) => a.result === 'not_present').length,
        total: accessories.length,
        items: prepare(accessories, true),
        isAccessories: true,
      });
    }
    return out;
  }, [categories, accessories, resultFilter, sortMode, t]);

  const visibleSections = useMemo(
    () => (resultFilter !== 'all' ? sections.filter((s) => s.items.length > 0) : sections),
    [sections, resultFilter],
  );

  const remainingCount = useMemo(
    () => sections.reduce((acc, s) => acc + (s.total - s.done), 0),
    [sections],
  );

  const currentSection =
    sections.find((s) => s.key === currentKey) ?? visibleSections[0] ?? null;

  // Scroll spy: the jump bar names the last section whose top has passed
  // under the bar. Direct measurement beats an IntersectionObserver here:
  // the previous section keeps intersecting any "reading zone" long after
  // the next one has started, which mislabels the bar.
  useEffect(() => {
    const order = visibleSections.map((s) => s.key);
    if (!order.length) return undefined;
    let raf = 0;
    const compute = () => {
      raf = 0;
      let current = order[0];
      for (const key of order) {
        const el = sectionRefs.current[key];
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) current = key;
        else break;
      }
      setCurrentKey(current);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(compute); };
    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [visibleSections]);

  function jumpTo(key) {
    setPickerOpen(false);
    const target = sections.find((s) => s.key === key);
    // Jumping to a section the filter has emptied means the user wants to
    // see it anyway: drop the filter first. Same for a collapsed card.
    const needsAll = resultFilter !== 'all' && target && target.items.length === 0;
    if (needsAll) setResultFilter('all');
    setCollapsedKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    setCurrentKey(key);
    setTimeout(() => {
      sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, needsAll ? 200 : 80);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deletePDI(id);
      navigate('/');
    } catch (err) {
      setDeleteError(err.message || t('detail.errorDelete'));
      setDeleting(false);
    }
  }

  async function handleTransition(newStatus, currentElapsed) {
    setTransitioning(true);
    setTransError('');
    try {
      switch (newStatus) {
        case 'in_progress':
          if (pdi.status === 'not_started') await startPDI(id, user.uid);
          else                              await resumePDI(id, user.uid);
          break;
        case 'paused':
          await pausePDI(id, user.uid, currentElapsed);
          break;
        case 'completed':
          // item_stats aggregates are recorded server-side by the
          // onPdiCompleted Cloud Function (functions/index.js).
          await completePDI(id, user.uid, currentElapsed);
          break;
        case 'unable_to_complete':
          await markUnableToComplete(id, user.uid, currentElapsed);
          break;
        default:
          // M8: guard against unexpected status values from future transitions
          console.warn('Unhandled transition status:', newStatus);
          break;
      }
    } catch (err) {
      setTransError(err.message || t('detail.errorTransition'));
    } finally {
      setTransitioning(false);
    }
  }

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Box>
        <Skeleton variant="rectangular" height={140} sx={{ borderRadius: 2, mb: 2 }} />
        <Skeleton variant="rectangular" height={48} sx={{ borderRadius: 1, mb: 2 }} />
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} variant="rectangular" height={110} sx={{ borderRadius: 2, mb: 1.5 }} />
        ))}
      </Box>
    );
  }

  if (error || !pdi) {
    return (
      <Box>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error?.message ?? t('detail.notFound')}
        </Alert>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/')}>
          {t('detail.back')}
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 2 }}>
      {/* Back nav */}
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/')}
        sx={{ color: 'text.secondary', mb: 1.5, pl: 0 }}
      >
        {t('nav.dashboard')}
      </Button>

      {/* PDI header — status, timer, progress */}
      <PDIHeader
        pdi={pdi}
        items={items}
        transitions={transitions}
        onTransition={handleTransition}
        transitioning={transitioning}
        canDelete={canDelete}
        onDelete={() => setDeleteOpen(true)}
        onEditTechs={canManageTechs ? () => setTechsOpen(true) : null}
      />

      {/* Mounted only while open so its selection re-seeds from the PDI. */}
      {canManageTechs && techsOpen && (
        <AssignTechsDialog
          open
          onClose={() => setTechsOpen(false)}
          pdi={pdi}
        />
      )}

      {transError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setTransError('')}>
          {transError}
        </Alert>
      )}

      {/* Paused / not started notice */}
      {pdi.status === 'not_started' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('detail.noticeNotStarted')}
        </Alert>
      )}
      {pdi.status === 'paused' && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t('detail.noticePaused')}
        </Alert>
      )}
      {['completed', 'unable_to_complete'].includes(pdi.status) && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {pdi.status === 'completed' ? t('detail.noticeCompleted') : t('detail.noticeUnable')}
        </Alert>
      )}

      {/* Reports — available once the inspection is complete */}
      {pdi.status === 'completed' && (
        <ReportPanel
          pdi={pdi}
          items={items}
          uid={user.uid}
          canGenerate={canGenerateReports(pdi, userProfile)}
        />
      )}

      {/* Sticky jump bar: where am I, jump anywhere, narrow to what's left.
          Replaces the scrolling category tabs — the checklist itself is one
          continuous list, the way the unit actually gets walked. */}
      <Box sx={{
        // The mobile shell's app bar is sticky at the window top with a
        // higher z-index; this bar must clear it or it slides underneath.
        position: 'sticky', top: { xs: 52, md: 0 }, zIndex: 5,
        display: 'flex', gap: 1, alignItems: 'center',
        py: 1, mb: 1,
        bgcolor: 'background.default',
      }}>
        <Button
          onClick={() => setPickerOpen(true)}
          endIcon={<UnfoldMoreIcon sx={{ color: 'text.secondary' }} />}
          sx={{
            flex: 1, minHeight: 48, px: 2,
            justifyContent: 'space-between',
            bgcolor: 'background.paper',
            border: '1px solid', borderColor: 'divider',
            color: 'text.primary',
            '&:hover': { bgcolor: 'background.paper' },
          }}
        >
          <Stack direction="row" alignItems="baseline" gap={1.25} sx={{ minWidth: 0 }}>
            <Typography component="span" sx={{
              fontFamily: DISPLAY_FONT, fontWeight: 600, fontSize: 16.5,
              letterSpacing: 0.6, textTransform: 'uppercase',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {currentSection?.name ?? t('detail.checklist')}
            </Typography>
            {currentSection && (
              <Typography component="span" sx={{ fontFamily: MONO_FONT, fontSize: 12.5, color: 'text.secondary' }}>
                {currentSection.done}/{currentSection.total}
              </Typography>
            )}
          </Stack>
        </Button>
        {/* Phone keeps the one-tap Remaining toggle (verified in the bay). */}
        <Chip
          label={t('detail.remaining', { count: remainingCount })}
          clickable
          onClick={() => setResultFilter((v) => (v === 'untested' ? 'all' : 'untested'))}
          variant={resultFilter === 'untested' ? 'filled' : 'outlined'}
          color={resultFilter === 'untested' ? 'primary' : 'default'}
          sx={{ height: 40, fontWeight: 600, px: 0.5, display: { xs: 'inline-flex', md: 'none' } }}
        />
        {/* Desk gets the full result filter and sort, for scanning a long
            PDI without scrolling the whole checklist. */}
        <TextField
          select
          size="small"
          label={t('detail.show')}
          value={resultFilter}
          onChange={(e) => setResultFilter(e.target.value)}
          sx={{ width: 170, display: { xs: 'none', md: 'flex' }, bgcolor: 'background.paper' }}
        >
          {RESULT_FILTERS.map((f) => (
            <MenuItem key={f.value} value={f.value}>{t(f.labelKey)}</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t('detail.order')}
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value)}
          sx={{ width: 190, display: { xs: 'none', md: 'flex' }, bgcolor: 'background.paper' }}
        >
          {SORT_MODES.map((m) => (
            <MenuItem key={m.value} value={m.value}>{t(m.labelKey)}</MenuItem>
          ))}
        </TextField>
      </Box>

      {/* The checklist. Desk: a two-column grid of section cards, each with
          its header pinned and rows scrolling inside the card, so the page
          stays short no matter how long a section runs. Bay: one continuous
          list with section headers, unchanged. */}
      {dense && resultFilter !== 'all' ? (
        /* Filtered desk view: everything that matches, in one card, with
           slim section subheaders — one place to read all the fails. */
        visibleSections.length > 0 && (
          <Card key={`filtered-${resultFilter}-${sortMode}`} sx={{ mt: 1, ...FADE_RISE }}>
            {visibleSections.map((s, si) => (
              <Box
                key={s.key}
                data-section={s.key}
                ref={(el) => { sectionRefs.current[s.key] = el; }}
                sx={{ scrollMarginTop: 76 }}
              >
                <Stack direction="row" alignItems="center" gap={1.5} sx={{
                  px: 2, py: 1,
                  bgcolor: (th) => alpha(th.palette.primary.main, th.palette.mode === 'dark' ? 0.10 : 0.05),
                  borderBottom: '1px solid', borderColor: 'divider',
                  ...(si > 0 && { borderTop: '1px solid', borderTopColor: 'divider' }),
                }}>
                  <Typography sx={{
                    fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 15.5,
                    letterSpacing: 1.2, textTransform: 'uppercase', color: 'text.primary',
                  }}>
                    {s.name}
                  </Typography>
                  <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, color: 'text.secondary' }}>
                    {s.done}/{s.total}
                  </Typography>
                  {s.fails > 0 && (
                    <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, fontWeight: 600, color: 'error.main' }}>
                      {t('detail.failCount', { count: s.fails })}
                    </Typography>
                  )}
                </Stack>
                {s.isAccessories ? (
                  <Box sx={{ p: 1.5 }}>
                    <AccessoryChecklist
                      pdiId={id}
                      accessories={s.items}
                      uid={user.uid}
                      disabled={!editable}
                    />
                  </Box>
                ) : (
                  s.items.map((item, idx) => (
                    <Box key={item.id}>
                      {idx > 0 && <Divider />}
                      <ItemCard pdiId={id} item={item} uid={user.uid} disabled={!editable} />
                    </Box>
                  ))
                )}
              </Box>
            ))}
          </Card>
        )
      ) : dense ? (
        /* Multi-column flow instead of a grid: columns pack independently,
           so a short section snugs up under its neighbor instead of leaving
           a gutter beside a tall one. break-inside keeps cards whole. */
        <Box key={`grid-${sortMode}`} sx={{
          columnWidth: '520px',
          columnGap: 2,
          mt: 1,
          ...FADE_RISE,
        }}>
          {visibleSections.map((s) => {
            const isCollapsed = collapsedKeys.has(s.key);
            return (
            <Card
              key={s.key}
              data-section={s.key}
              ref={(el) => { sectionRefs.current[s.key] = el; }}
              sx={{ scrollMarginTop: 76, breakInside: 'avoid', mb: 2 }}
            >
              <Stack
                direction="row"
                alignItems="center"
                gap={1.5}
                onClick={() => toggleCollapsed(s.key)}
                sx={{
                  px: 2, py: 1.5,
                  cursor: 'pointer',
                  userSelect: 'none',
                  borderBottom: isCollapsed ? 'none' : '1px solid',
                  borderColor: 'divider',
                  // A whisper of the operator blue sets headers apart from
                  // the rows without competing with status colors.
                  bgcolor: (th) => alpha(th.palette.primary.main, th.palette.mode === 'dark' ? 0.10 : 0.05),
                  transition: 'background-color 150ms ease-out',
                  '&:hover': {
                    bgcolor: (th) => alpha(th.palette.primary.main, th.palette.mode === 'dark' ? 0.16 : 0.09),
                  },
                }}
              >
                <Typography sx={{
                  fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 17,
                  letterSpacing: 1.2, textTransform: 'uppercase',
                }}>
                  {s.name}
                </Typography>
                <Typography sx={{ fontFamily: MONO_FONT, fontSize: 13, color: 'text.secondary' }}>
                  {s.done}/{s.total}
                </Typography>
                {s.fails > 0 && (
                  <Typography sx={{ fontFamily: MONO_FONT, fontSize: 13, fontWeight: 600, color: 'error.main' }}>
                    {t('detail.failCount', { count: s.fails })}
                  </Typography>
                )}
                <IconButton
                  size="small"
                  aria-expanded={!isCollapsed}
                  aria-label={s.name}
                  onClick={(e) => { e.stopPropagation(); toggleCollapsed(s.key); }}
                  sx={{ ml: 'auto', p: 0.25 }}
                >
                  <ExpandMoreIcon sx={{
                    transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                    transform: isCollapsed ? 'rotate(-90deg)' : 'none',
                    color: 'text.secondary',
                  }} />
                </IconButton>
              </Stack>
              <Collapse in={!isCollapsed} timeout={200}>
                <Box sx={{ ...(s.isAccessories && { p: 1.5 }) }}>
                  {s.isAccessories ? (
                    <AccessoryChecklist
                      pdiId={id}
                      accessories={s.items}
                      uid={user.uid}
                      disabled={!editable}
                    />
                  ) : (
                    s.items.map((item, idx) => (
                      <Box key={item.id}>
                        {idx > 0 && <Divider />}
                        <ItemCard pdiId={id} item={item} uid={user.uid} disabled={!editable} />
                      </Box>
                    ))
                  )}
                </Box>
              </Collapse>
            </Card>
            );
          })}
        </Box>
      ) : (
        <Box key={`list-${resultFilter}-${sortMode}`} sx={FADE_RISE}>
        {visibleSections.map((s) => (
          <Box
            key={s.key}
            data-section={s.key}
            ref={(el) => { sectionRefs.current[s.key] = el; }}
            sx={{ scrollMarginTop: 126 }}
          >
            <Stack direction="row" alignItems="center" gap={1.5} sx={{ mt: 2.5, mb: 1.25 }}>
              <Typography sx={{
                fontFamily: DISPLAY_FONT, fontWeight: 600, fontSize: 15,
                letterSpacing: 1.2, textTransform: 'uppercase', color: 'text.secondary',
              }}>
                {s.name}
              </Typography>
              <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, color: 'text.disabled' }}>
                {s.done}/{s.total}
              </Typography>
              {s.fails > 0 && (
                <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, fontWeight: 600, color: 'error.main' }}>
                  {t('detail.failCount', { count: s.fails })}
                </Typography>
              )}
              <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
            </Stack>
            {s.isAccessories ? (
              <AccessoryChecklist
                pdiId={id}
                accessories={s.items}
                uid={user.uid}
                disabled={!editable}
              />
            ) : (
              s.items.map((item) => (
                <ItemCard
                  key={item.id}
                  pdiId={id}
                  item={item}
                  uid={user.uid}
                  disabled={!editable}
                />
              ))
            )}
          </Box>
        ))}
        </Box>
      )}

      {resultFilter !== 'all' && visibleSections.length === 0 && (
        <Alert
          severity={resultFilter === 'untested' ? 'success' : 'info'}
          sx={{ mt: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => setResultFilter('all')}>
              {t('detail.showAll')}
            </Button>
          }
        >
          {resultFilter === 'untested' ? t('detail.allEvaluated') : t('detail.noMatch')}
        </Alert>
      )}

      {/* Section picker — bottom sheet sized for gloves */}
      <Drawer
        anchor="bottom"
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        slotProps={{
          paper: {
            sx: {
              borderTopLeftRadius: 14, borderTopRightRadius: 14,
              maxHeight: '75vh', maxWidth: 560, mx: 'auto',
              pb: 'env(safe-area-inset-bottom)',
            },
          },
        }}
      >
        <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ px: 2.5, pt: 2, pb: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{t('detail.jumpTitle')}</Typography>
          <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, color: 'text.secondary' }}>
            {t('detail.remainingCount', { count: remainingCount })}
          </Typography>
        </Stack>
        <List sx={{ pt: 0, pb: 1, overflowY: 'auto' }}>
          {sections.map((s) => {
            const complete = s.done === s.total;
            return (
              <ListItem key={s.key} disablePadding>
                <ListItemButton onClick={() => jumpTo(s.key)} sx={{ minHeight: 52, px: 2.5, gap: 1.5 }}>
                  <Typography sx={{
                    flex: 1, fontWeight: 600, fontSize: 15,
                    color: complete ? 'text.secondary' : 'text.primary',
                  }}>
                    {s.name}
                  </Typography>
                  {s.fails > 0 && (
                    <Typography sx={{ fontFamily: MONO_FONT, fontSize: 12.5, fontWeight: 600, color: 'error.main' }}>
                      {t('detail.failCount', { count: s.fails })}
                    </Typography>
                  )}
                  <Typography sx={{ fontFamily: MONO_FONT, fontSize: 13, color: 'text.secondary' }}>
                    {s.done}/{s.total}
                  </Typography>
                  {complete && <CheckIcon sx={{ fontSize: 18, color: 'success.main' }} />}
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      </Drawer>

      {/* Suggest new item FAB — visible when PDI is active */}
      {editable && pdi.status === 'in_progress' && (
        <SuggestItemDrawer manufacturer={pdi.manufacturer} />
      )}

      {/* Delete confirmation — admin only */}
      <Dialog open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)}>
        <DialogTitle>{t('detail.deleteTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText component="div">
            {t('detail.deleteBody', { ro: pdi.repairOrderNumber, count: items.length })}
            {pdi.status === 'completed' && ` ${t('detail.deleteAnalytics')}`}
            {' '}{t('detail.deleteFinal')}
          </DialogContentText>
          {deleteError && (
            <Alert severity="error" sx={{ mt: 2 }}>{deleteError}</Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)} disabled={deleting}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDelete}
            disabled={deleting}
            startIcon={deleting ? <CircularProgress size={14} color="inherit" /> : null}
          >
            {deleting ? t('detail.deleting') : t('detail.deletePdi')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
