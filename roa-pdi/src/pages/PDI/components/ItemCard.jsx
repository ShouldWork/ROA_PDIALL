import { useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Stack, Divider, Alert, TextField,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { updateItemResult, updateItemNote } from '../../../services/pdi';
import { localizedItemText, localizedSubcategory } from '../../../utils/localized';
import ImageUploadStrip from './ImageUploadStrip';
import FailDialog from './FailDialog';

export default function ItemCard({ pdiId, item, uid, disabled }) {
  const { t } = useTranslation();
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [failOpen,    setFailOpen]    = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft,   setNoteDraft]   = useState('');
  const [noteSaving,  setNoteSaving]  = useState(false);

  async function handleResult(result) {
    if (disabled || saving) return;

    // Tapping the active result clears it back to untested — "untested" is
    // the default state, not a fourth button.
    const next = item.result === result ? 'untested' : result;

    // Failing requires evidence — collected in the dialog, saved from there.
    if (next === 'fail') {
      setFailOpen(true);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateItemResult(pdiId, item.id, next, uid);
    } catch {
      // H5: surface write failures so the technician knows to retry
      setError(t('item.saveError'));
    } finally {
      setSaving(false);
    }
  }

  function startNoteEdit() {
    setNoteDraft(item.note ?? '');
    setEditingNote(true);
  }

  async function handleNoteSave() {
    setNoteSaving(true);
    setError('');
    try {
      await updateItemNote(pdiId, item.id, noteDraft, uid);
      setEditingNote(false);
    } catch {
      setError(t('item.saveError'));
    } finally {
      setNoteSaving(false);
    }
  }

  const isPass = item.result === 'pass';
  const isFail = item.result === 'fail';
  const isNA   = item.result === 'not_applicable';

  return (
    <Card sx={{ mb: 1.5 }}>
      <CardContent sx={{ pb: '12px !important' }}>
        {/* Subcategory label */}
        {item.subcategory && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}
          >
            {localizedSubcategory(item)}
          </Typography>
        )}

        {/* Item text */}
        <Typography variant="body1" sx={{ mt: 0.25, mb: 2, lineHeight: 1.5, fontSize: { xs: 15, sm: 16 } }}>
          {localizedItemText(item)}
        </Typography>

        {/* Result controls — two big glove-sized buttons, stacked on phones,
            side by side from 600px up (7-inch tablets and desks). Untested
            is the default state: tapping the active result clears it. N/A
            stays available but small; it is the rare case. */}
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          gap: 1,
        }}>
          <Button
            variant={isPass ? 'contained' : 'outlined'}
            color="success"
            disabled={disabled || saving}
            onClick={() => handleResult('pass')}
            startIcon={isPass ? <CheckIcon /> : null}
            sx={{
              minHeight: { xs: 52, sm: 48 },
              fontSize: 15.5,
              fontWeight: 700,
              ...(!isPass && { borderColor: 'divider', color: 'text.secondary' }),
              '&.Mui-disabled': isPass
                ? { bgcolor: 'success.main', color: 'success.contrastText', opacity: 0.65 }
                : undefined,
            }}
          >
            {t('item.pass')}
          </Button>
          <Button
            variant={isFail ? 'contained' : 'outlined'}
            color="error"
            disabled={disabled || saving}
            onClick={() => handleResult('fail')}
            startIcon={isFail ? <CloseIcon /> : null}
            sx={{
              minHeight: { xs: 52, sm: 48 },
              fontSize: 15.5,
              fontWeight: 700,
              ...(!isFail && { borderColor: 'error.main', color: 'error.main' }),
              '&.Mui-disabled': isFail
                ? { bgcolor: 'error.main', color: 'error.contrastText', opacity: 0.65 }
                : undefined,
            }}
          >
            {t('item.fail')}
          </Button>
        </Box>
        <Button
          size="small"
          disabled={disabled || saving}
          onClick={() => handleResult('not_applicable')}
          sx={{
            mt: 0.75,
            minHeight: 36,
            px: 1.5,
            fontWeight: 600,
            color: isNA ? 'text.primary' : 'text.secondary',
            bgcolor: isNA ? 'action.selected' : 'transparent',
          }}
        >
          {isNA ? t('item.naActive') : t('item.na')}
        </Button>

        {error && (
          <Alert severity="error" sx={{ mt: 1, py: 0, fontSize: 12 }}>{error}</Alert>
        )}

        {/* Note — always viewable; editable while the PDI is in progress */}
        {editingNote ? (
          <Box sx={{ mt: 1.5 }}>
            <TextField
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              multiline
              minRows={2}
              fullWidth
              size="small"
              autoFocus
              disabled={noteSaving}
              placeholder={t('item.notePlaceholder')}
            />
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 0.5 }}>
              <Button size="small" onClick={() => setEditingNote(false)} disabled={noteSaving}>
                {t('common.cancel')}
              </Button>
              <Button size="small" variant="contained" onClick={handleNoteSave} disabled={noteSaving}>
                {noteSaving ? t('common.saving') : t('item.saveNote')}
              </Button>
            </Stack>
          </Box>
        ) : item.note ? (
          <Box
            onClick={!disabled ? startNoteEdit : undefined}
            sx={{
              mt: 1.5, px: 1.25, py: 1,
              bgcolor: 'action.hover',
              borderRadius: 1,
              cursor: !disabled ? 'pointer' : 'default',
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}
            >
              {t('item.note')}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {item.note}
            </Typography>
          </Box>
        ) : !disabled ? (
          <Button
            size="small"
            startIcon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={startNoteEdit}
            sx={{ mt: 1, color: 'text.secondary', minHeight: 36 }}
          >
            {t('item.addNote')}
          </Button>
        ) : null}

        {/* Image upload — shown when in progress (not disabled) or images exist */}
        {(!disabled || item.images?.length > 0) && (
          <>
            <Divider sx={{ mt: 1.5, mb: 0 }} />
            <ImageUploadStrip
              pdiId={pdiId}
              itemId={item.id}
              images={item.images ?? []}
              uid={uid}
              disabled={disabled}
            />
          </>
        )}
      </CardContent>

      <FailDialog
        open={failOpen}
        onClose={() => setFailOpen(false)}
        pdiId={pdiId}
        item={item}
        uid={uid}
      />
    </Card>
  );
}
