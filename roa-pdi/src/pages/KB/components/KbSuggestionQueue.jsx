import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, Box, Typography, Button, Stack,
  Card, CardContent, IconButton, Alert, Chip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CheckIcon from '@mui/icons-material/Check';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../../contexts/AuthContext';
import { resolveKbSuggestion } from '../../../services/kb';
import { MONO_FONT } from '../../../theme';

function formatDate(ts) {
  return ts?.toDate ? dayjs(ts.toDate()).format('MMM D, h:mm A') : '';
}

/**
 * Office review queue for KB suggestions (admin / service writer).
 * Nothing is applied automatically: the reviewer opens the article, makes the
 * edit themselves (or creates the article), then marks the suggestion done.
 * Dismiss is for suggestions not worth acting on.
 */
export default function KbSuggestionQueue({ open, onClose, suggestions }) {
  const { user }   = useAuth();
  const { t }      = useTranslation();
  const navigate   = useNavigate();
  const [error,   setError]   = useState('');
  const [busyId,  setBusyId]  = useState(null);

  async function resolve(suggId, status) {
    setBusyId(suggId);
    setError('');
    try {
      await resolveKbSuggestion(suggId, user.uid, status);
    } catch {
      setError(t('kb.queue.error'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        {t('kb.queue.title')}
        <IconButton onClick={onClose} size="small" sx={{ position: 'absolute', right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pb: 3 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {suggestions.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            {t('kb.queue.empty')}
          </Typography>
        )}

        <Stack spacing={1.5}>
          {suggestions.map((s) => (
            <Card key={s.id} variant="outlined">
              <CardContent sx={{ pb: '12px !important' }}>
                {/* What it is about */}
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap mb={0.75}>
                  {s.articleId ? (
                    <Chip
                      label={s.articleTitle || t('kb.queue.article')}
                      size="small"
                      variant="outlined"
                      icon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                      onClick={() => { onClose(); navigate(`/kb/${s.articleId}`); }}
                      sx={{ fontWeight: 600, maxWidth: 280 }}
                    />
                  ) : s.type === 'document' ? (
                    <Chip label={t('kb.queue.documentRequest')} size="small" color="primary" sx={{ fontWeight: 600 }} />
                  ) : (
                    <Chip label={t('kb.queue.newArticle')} size="small" color="secondary" sx={{ fontWeight: 600 }} />
                  )}
                </Stack>

                <Typography variant="body2" sx={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                  {s.text}
                </Typography>

                <Stack
                  direction="row" alignItems="center" justifyContent="space-between"
                  spacing={1} mt={1} flexWrap="wrap" useFlexGap
                >
                  <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                    {[
                      s.suggestedByName,
                      formatDate(s.createdAt),
                      s.crossPostId ? t('kb.queue.forwarded') : null,
                    ].filter(Boolean).join(' · ')}
                  </Typography>
                  <Box sx={{ flexShrink: 0 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      color="success"
                      startIcon={<CheckIcon />}
                      disabled={busyId === s.id}
                      onClick={() => resolve(s.id, 'done')}
                      sx={{ minWidth: 'unset', px: 1, mr: 0.5 }}
                    >
                      {t('kb.queue.done')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<CloseIcon />}
                      disabled={busyId === s.id}
                      onClick={() => resolve(s.id, 'dismissed')}
                      sx={{ minWidth: 'unset', px: 1 }}
                    >
                      {t('kb.queue.dismiss')}
                    </Button>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
