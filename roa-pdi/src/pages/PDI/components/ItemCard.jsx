import { useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Stack, Divider, Alert, TextField,
  useMediaQuery, useTheme, IconButton, Tooltip,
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
  // Desk mode (md+): one scannable row per item instead of a tall touch
  // card. Phones and 7-inch tablets keep the glove-first layout unchanged.
  const dense = useMediaQuery(useTheme().breakpoints.up('md'));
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

  // Desk rows live inside one card per section (the parent draws it), so
  // the row itself is chromeless; the bay keeps one card per item.
  const Wrapper = dense ? Box : Card;

  return (
    <Wrapper sx={dense
      ? { '&:hover .add-note-btn, &:focus-within .add-note-btn': { opacity: 1 } }
      : { mb: 1.5 }
    }>
      <CardContent sx={{
        pb: dense ? '10px !important' : '12px !important',
        pt: dense ? 1.25 : undefined,
        display: dense ? 'grid' : 'block',
        gridTemplateColumns: dense ? 'minmax(0, 1fr) auto' : undefined,
        columnGap: dense ? 2.5 : undefined,
        alignItems: 'center',
      }}>
        {/* Text block */}
        <Box>
          {item.subcategory && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}
            >
              {localizedSubcategory(item)}
            </Typography>
          )}
          <Typography variant="body1" sx={{
            mt: 0.25,
            mb: dense ? 0 : 2,
            lineHeight: 1.45,
            fontSize: dense ? 14.5 : { xs: 15, sm: 16 },
          }}>
            {localizedItemText(item)}
          </Typography>
        </Box>

        {/* Result controls. Bay mode: two big glove-sized buttons, stacked
            on phones, side by side on 7-inch tablets, N/A small below.
            Desk mode: one compact row of all three, right-aligned. Untested
            is the default state: tapping the active result clears it. */}
        <Box sx={dense
          ? { display: 'flex', gap: 0.75, alignItems: 'center', flexShrink: 0 }
          : { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }
        }>
          <Button
            variant={isPass ? 'contained' : 'outlined'}
            color="success"
            disabled={disabled || saving}
            onClick={() => handleResult('pass')}
            startIcon={isPass ? <CheckIcon /> : null}
            sx={{
              minHeight: dense ? 34 : { xs: 52, sm: 48 },
              px: dense ? 2 : undefined,
              fontSize: dense ? 13.5 : 15.5,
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
              minHeight: dense ? 34 : { xs: 52, sm: 48 },
              px: dense ? 2 : undefined,
              fontSize: dense ? 13.5 : 15.5,
              fontWeight: 700,
              ...(!isFail && { borderColor: 'error.main', color: 'error.main' }),
              '&.Mui-disabled': isFail
                ? { bgcolor: 'error.main', color: 'error.contrastText', opacity: 0.65 }
                : undefined,
            }}
          >
            {t('item.fail')}
          </Button>
          {dense && (
            <Button
              size="small"
              disabled={disabled || saving}
              onClick={() => handleResult('not_applicable')}
              sx={{
                minHeight: 34,
                px: 1.5,
                fontWeight: 600,
                color: isNA ? 'text.primary' : 'text.secondary',
                bgcolor: isNA ? 'action.selected' : 'transparent',
              }}
            >
              {isNA ? t('item.naActive') : t('item.na')}
            </Button>
          )}
          {dense && !disabled && !item.note && !editingNote && (
            <Tooltip title={t('item.addNote')}>
              <IconButton
                size="small"
                className="add-note-btn"
                onClick={startNoteEdit}
                sx={{ opacity: 0, transition: 'opacity 120ms', '&:focus-visible': { opacity: 1 } }}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        {!dense && (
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
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 1, py: 0, fontSize: 12, gridColumn: '1 / -1' }}>{error}</Alert>
        )}

        {/* Note — always viewable; editable while the PDI is in progress */}
        {editingNote ? (
          <Box sx={{ mt: 1.5, gridColumn: '1 / -1' }}>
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
              mt: dense ? 1 : 1.5, px: 1.25, py: dense ? 0.75 : 1,
              bgcolor: 'action.hover',
              borderRadius: 1,
              cursor: !disabled ? 'pointer' : 'default',
              gridColumn: '1 / -1',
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
        ) : !disabled && !dense ? (
          <Button
            size="small"
            startIcon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={startNoteEdit}
            sx={{ mt: 1, color: 'text.secondary', minHeight: 36, justifySelf: 'start', gridColumn: '1 / -1' }}
          >
            {t('item.addNote')}
          </Button>
        ) : null}

        {/* Image upload. Bay mode always offers it while editable; desk mode
            only shows the strip when photos exist (photos are captured in
            the bay, and hiding the empty strip keeps desk rows short). */}
        {((!dense && !disabled) || item.images?.length > 0) && (
          <Box sx={{ gridColumn: '1 / -1' }}>
            <Divider sx={{ mt: 1.5, mb: 0 }} />
            <ImageUploadStrip
              pdiId={pdiId}
              itemId={item.id}
              images={item.images ?? []}
              uid={uid}
              disabled={disabled}
            />
          </Box>
        )}
      </CardContent>

      <FailDialog
        open={failOpen}
        onClose={() => setFailOpen(false)}
        pdiId={pdiId}
        item={item}
        uid={uid}
      />
    </Wrapper>
  );
}
