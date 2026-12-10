import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
  Button, Alert, List, ListItemButton, ListItemIcon, ListItemText,
  Checkbox, Chip, CircularProgress,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useTechnicians } from '../../../hooks/useActiveUsers';
import { updateAssignedTechs } from '../../../services/pdi';
import { pdiTechIds } from '../../../utils/assignment';

/**
 * Admin / Service Writer dialog for changing which technicians a PDI is
 * assigned to. Selection order is kept: the first technician in the list is
 * the primary (whose uid is denormalized onto items for the rules fast path).
 * Toggling an unchecked tech appends them, so adding a second tech to an
 * in-flight PDI never changes the primary.
 *
 * Mounted fresh on each open (the caller renders it conditionally), so the
 * selection seeds from the PDI in the useState initializer — no effect, per
 * the repo's react-hooks/set-state-in-effect rule.
 */
export default function AssignTechsDialog({ open, onClose, pdi }) {
  const { t } = useTranslation();
  const { technicians, loading } = useTechnicians();

  const [selected, setSelected] = useState(() => pdiTechIds(pdi)); // uids, primary first
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState('');

  // Names for techs no longer in the active list (deactivated users) come
  // from the names stored on the PDI itself.
  const storedNames = {};
  const ids = pdiTechIds(pdi);
  const names = Array.isArray(pdi?.techNames) && pdi.techNames.length
    ? pdi.techNames
    : [pdi?.technicianName].filter(Boolean);
  ids.forEach((uid, i) => { storedNames[uid] = names[i] ?? ''; });

  const nameOf = (uid) =>
    technicians.find((x) => x.id === uid)?.displayName ?? storedNames[uid] ?? '';

  // Everyone selectable: active technicians plus any currently assigned tech
  // who has since been deactivated (so they can still be unassigned).
  const choices = [
    ...technicians.map((x) => x.id),
    ...selected.filter((uid) => !technicians.some((x) => x.id === uid)),
  ];

  function toggle(uid) {
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]);
  }

  async function handleSave() {
    if (!selected.length) return;
    setSaving(true);
    setError('');
    try {
      await updateAssignedTechs(pdi.id, selected.map((uid) => ({ id: uid, name: nameOf(uid) })));
      onClose();
    } catch (err) {
      setError(err.message || t('detail.errorTechs'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('detail.techsDialogTitle')}</DialogTitle>
      <DialogContent>
        <DialogContentText variant="body2" sx={{ mb: 1 }}>
          {t('detail.techsPrimaryHint')}
        </DialogContentText>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        {loading ? (
          <CircularProgress size={22} sx={{ my: 2 }} />
        ) : (
          <List dense disablePadding>
            {choices.map((uid) => (
              <ListItemButton key={uid} onClick={() => toggle(uid)} disabled={saving}>
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <Checkbox edge="start" checked={selected.includes(uid)} size="small" disableRipple tabIndex={-1} />
                </ListItemIcon>
                <ListItemText primary={nameOf(uid)} />
                {selected[0] === uid && (
                  <Chip label={t('detail.techsPrimary')} size="small" variant="outlined" sx={{ fontSize: 10.5, height: 20 }} />
                )}
              </ListItemButton>
            ))}
          </List>
        )}
        {!selected.length && !loading && (
          <Alert severity="warning" sx={{ mt: 1 }}>{t('detail.techsAtLeastOne')}</Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
        <Button variant="contained" onClick={handleSave} disabled={saving || !selected.length}>
          {saving ? t('common.saving') : t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
