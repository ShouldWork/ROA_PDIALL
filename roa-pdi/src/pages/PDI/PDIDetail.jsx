import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Alert,
  CircularProgress, Stack, Skeleton, Chip, Drawer,
  List, ListItem, ListItemButton,
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
} from '@mui/material';
import ArrowBackIcon  from '@mui/icons-material/ArrowBack';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import CheckIcon      from '@mui/icons-material/Check';
import { useTranslation } from 'react-i18next';
import { usePDI }    from '../../hooks/usePDI';
import { useAuth }   from '../../contexts/AuthContext';
import {
  startPDI, pausePDI, resumePDI, completePDI,
  markUnableToComplete, deletePDI,
} from '../../services/pdi';
import { availableTransitions } from '../../utils/pdiStatus';
import { localizedCategory } from '../../utils/localized';
import PDIHeader           from './components/PDIHeader';
import ItemCard            from './components/ItemCard';
import AccessoryChecklist  from './components/AccessoryChecklist';
import SuggestItemDrawer   from './components/SuggestItemDrawer';
import ReportPanel         from './components/ReportPanel';
import { DISPLAY_FONT, MONO_FONT } from '../../theme';

// An item counts as evaluated once it has any recorded result. Accessories
// use null as their untouched state.
const isDone = (result) => result != null && result !== 'untested';

// Determines if the current user can edit this PDI
function canEdit(pdi, userProfile) {
  if (!pdi || !userProfile) return false;
  if (['completed', 'unable_to_complete'].includes(pdi.status)) return false;
  if (userProfile.role === 'admin' || userProfile.role === 'service_writer') return true;
  return pdi.assignedTo === userProfile.uid;
}

// Who can generate/regenerate reports. Unlike editing, this stays available
// after completion — admins, service writers, and the assigned technician.
function canGenerateReports(pdi, userProfile) {
  if (!pdi || !userProfile) return false;
  if (userProfile.role === 'admin' || userProfile.role === 'service_writer') return true;
  return pdi.assignedTo === userProfile.uid;
}

export default function PDIDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { t }    = useTranslation();
  const { user, userProfile } = useAuth();

  const { pdi, items, categories, accessories, loading, error } = usePDI(id);

  const [pickerOpen,    setPickerOpen]    = useState(false);
  const [remainingOnly, setRemainingOnly] = useState(false);
  const [currentKey,    setCurrentKey]    = useState('');
  const sectionRefs = useRef({});
  const [transitioning,setTransitioning]= useState(false);
  const [transError,   setTransError]   = useState('');
  const [deleteOpen,   setDeleteOpen]   = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [deleteError,  setDeleteError]  = useState('');

  const editable    = canEdit(pdi, userProfile);
  const canDelete   = userProfile?.role === 'admin';
  const transitions = availableTransitions(pdi?.status, userProfile?.role);

  // One continuous checklist: categories are structure, not navigation. Each
  // section carries its own progress so the jump menu can show it, and the
  // "remaining" filter narrows every section to unfinished items.
  const sections = useMemo(() => {
    const out = categories.map((c) => ({
      key:   c.name,
      name:  localizedCategory(c.name, c.items[0]),
      done:  c.items.filter((i) => isDone(i.result)).length,
      fails: c.items.filter((i) => i.result === 'fail').length,
      total: c.items.length,
      items: remainingOnly ? c.items.filter((i) => !isDone(i.result)) : c.items,
      isAccessories: false,
    }));
    if (accessories.length) {
      out.push({
        key:   'Accessories',
        name:  t('accessories.title'),
        done:  accessories.filter((a) => a.result != null).length,
        fails: 0,
        total: accessories.length,
        items: remainingOnly ? accessories.filter((a) => a.result == null) : accessories,
        isAccessories: true,
      });
    }
    return out;
  }, [categories, accessories, remainingOnly, t]);

  const visibleSections = useMemo(
    () => (remainingOnly ? sections.filter((s) => s.items.length > 0) : sections),
    [sections, remainingOnly],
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
    // Jumping to a section the "remaining" filter has emptied means the
    // technician wants to see it anyway: drop the filter first.
    const needsAll = remainingOnly && target && target.items.length === 0;
    if (needsAll) setRemainingOnly(false);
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
      />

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
        <Chip
          label={t('detail.remaining', { count: remainingCount })}
          clickable
          onClick={() => setRemainingOnly((v) => !v)}
          variant={remainingOnly ? 'filled' : 'outlined'}
          color={remainingOnly ? 'primary' : 'default'}
          sx={{ height: 40, fontWeight: 600, px: 0.5 }}
        />
      </Box>

      {/* The checklist, one continuous list with section headers */}
      {visibleSections.map((s) => (
        <Box
          key={s.key}
          data-section={s.key}
          ref={(el) => { sectionRefs.current[s.key] = el; }}
          sx={{ scrollMarginTop: { xs: 126, md: 76 } }}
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

      {remainingOnly && visibleSections.length === 0 && (
        <Alert
          severity="success"
          sx={{ mt: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => setRemainingOnly(false)}>
              {t('detail.showAll')}
            </Button>
          }
        >
          {t('detail.allEvaluated')}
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
