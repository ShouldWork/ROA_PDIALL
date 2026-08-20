import { useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Stack, Divider, Alert, TextField,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { RESULT_CONFIG } from '../../../utils/pdiStatus';
import { updateItemResult, updateItemNote } from '../../../services/pdi';
import ImageUploadStrip from './ImageUploadStrip';
import FailDialog from './FailDialog';

const RESULTS = ['pass', 'fail', 'not_applicable', 'untested'];

export default function ItemCard({ pdiId, item, uid, disabled }) {
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [failOpen,    setFailOpen]    = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft,   setNoteDraft]   = useState('');
  const [noteSaving,  setNoteSaving]  = useState(false);

  async function handleResult(result) {
    if (disabled || saving || item.result === result) return;

    // Failing requires evidence — collected in the dialog, saved from there.
    if (result === 'fail') {
      setFailOpen(true);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateItemResult(pdiId, item.id, result, uid);
    } catch {
      // H5: surface write failures so the technician knows to retry
      setError('Failed to save. Please try again.');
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
      setError('Failed to save. Please try again.');
    } finally {
      setNoteSaving(false);
    }
  }

  return (
    <Card
      sx={{
        mb: 1.5,
        borderLeft: '4px solid',
        borderLeftColor:
          item.result === 'pass'             ? 'success.main'
          : item.result === 'fail'           ? 'error.main'
          : item.result === 'not_applicable' ? 'grey.400'
          : 'transparent',
      }}
    >
      <CardContent sx={{ pb: '12px !important' }}>
        {/* Subcategory label */}
        {item.subcategory && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}
          >
            {item.subcategory}
          </Typography>
        )}

        {/* Item text */}
        <Typography variant="body1" sx={{ mt: 0.25, mb: 2, lineHeight: 1.5, fontSize: { xs: 15, sm: 16 } }}>
          {item.itemText}
        </Typography>

        {/* Result buttons */}
        <Stack direction="row" spacing={1}>
          {RESULTS.map((result) => {
            const cfg    = RESULT_CONFIG[result];
            const active = item.result === result;
            return (
              <Button
                key={result}
                variant={active ? 'contained' : 'outlined'}
                size="small"
                disabled={disabled || saving}
                onClick={() => handleResult(result)}
                sx={{
                  flex: 1,
                  minHeight: 44,
                  fontSize: { xs: 12, sm: 13 },
                  fontWeight: 600,
                  ...(active && {
                    bgcolor: cfg.bg,
                    borderColor: cfg.bg,
                    color: cfg.text,
                    '&:hover': { bgcolor: cfg.bg, opacity: 0.9 },
                    '&.Mui-disabled': { bgcolor: cfg.bg, color: cfg.text, opacity: 0.7 },
                  }),
                  ...(!active && {
                    borderColor: 'divider',
                    color: 'text.secondary',
                  }),
                }}
              >
                {cfg.label}
              </Button>
            );
          })}
        </Stack>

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
              placeholder="Note"
            />
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 0.5 }}>
              <Button size="small" onClick={() => setEditingNote(false)} disabled={noteSaving}>
                Cancel
              </Button>
              <Button size="small" variant="contained" onClick={handleNoteSave} disabled={noteSaving}>
                {noteSaving ? 'Saving…' : 'Save note'}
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
              Note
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
            Add note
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
