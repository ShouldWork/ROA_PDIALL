import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Alert, CircularProgress,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { updateItemResult } from '../../../services/pdi';
import { localizedItemText } from '../../../utils/localized';
import ImageUploadStrip from './ImageUploadStrip';

/**
 * Failing an item requires evidence: a note describing the problem and at
 * least one photo. Photos upload through the shared ImageUploadStrip and
 * attach to the item immediately (they are harmless evidence either way);
 * the fail result and note are only written on confirm, in one transaction.
 */
export default function FailDialog({ open, onClose, pdiId, item, uid }) {
  const { t } = useTranslation();
  const [note,   setNote]   = useState('');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const hasPhoto = (item.images?.length ?? 0) > 0;
  const canSave  = note.trim().length > 0 && hasPhoto && !saving;

  function handleEnter() {
    setNote(item.note ?? '');
    setError('');
  }

  async function handleConfirm() {
    setSaving(true);
    setError('');
    try {
      await updateItemResult(pdiId, item.id, 'fail', uid, { note: note.trim() });
      onClose();
    } catch {
      setError(t('item.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      fullWidth
      maxWidth="xs"
      slotProps={{ transition: { onEnter: handleEnter } }}
    >
      <DialogTitle>{t('failDialog.title')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {localizedItemText(item)}
        </Typography>

        <TextField
          label={t('failDialog.whatFailed')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          multiline
          minRows={2}
          fullWidth
          required
          autoFocus
          disabled={saving}
          sx={{ mt: 0.5 }}
        />

        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 2, mb: 0.5 }}
          color={hasPhoto ? 'text.secondary' : 'error.main'}
        >
          {hasPhoto ? t('failDialog.photos') : t('failDialog.needPhoto')}
        </Typography>
        <ImageUploadStrip
          pdiId={pdiId}
          itemId={item.id}
          images={item.images ?? []}
          uid={uid}
          disabled={saving}
        />

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleConfirm}
          disabled={!canSave}
          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
        >
          {saving ? t('common.saving') : t('failDialog.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
