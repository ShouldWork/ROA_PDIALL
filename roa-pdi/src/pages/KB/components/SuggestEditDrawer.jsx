import { useState, useEffect } from 'react';
import {
  Drawer, Box, Typography, TextField, Button, Stack,
  IconButton, Alert, CircularProgress, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../contexts/AuthContext';
import { submitKbSuggestion, MAX_SUGGESTION_CHARS } from '../../../services/kb';

/**
 * Bottom drawer used to suggest a change to a KB article (`article` set) or,
 * from the KB list page (`article` null), to request a new article or a
 * document (manual, guide, spec sheet). Free text only; the office reviews
 * from the suggestion queue. Mirrors the PDI template SuggestItemDrawer
 * interaction.
 */
export default function SuggestEditDrawer({ open, onClose, article = null }) {
  const { user, userProfile } = useAuth();
  const { t } = useTranslation();
  const [text,       setText]       = useState('');
  const [type,       setType]       = useState('article'); // article | document
  const [submitting, setSubmitting] = useState(false);
  const [success,    setSuccess]    = useState(false);
  const [error,      setError]      = useState('');

  // Reset after the close transition, like SuggestItemDrawer.
  useEffect(() => {
    if (open) return undefined;
    const id = setTimeout(() => {
      setText('');
      setType('article');
      setSuccess(false);
      setError('');
    }, 300);
    return () => clearTimeout(id);
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await submitKbSuggestion({
        articleId:       article?.id ?? null,
        articleTitle:    article?.title ?? '',
        text,
        type:            article ? 'edit' : type,
        suggestedBy:     user.uid,
        suggestedByName: userProfile?.displayName ?? user?.displayName ?? '',
      });
      setSuccess(true);
    } catch {
      setError(t('kb.suggest.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '85vh' } }}
    >
      <Box sx={{ p: 3, maxWidth: 560, mx: 'auto', width: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: 'divider' }} />
        </Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
          <Typography variant="h6" fontWeight={700}>
            {article ? t('kb.suggest.title') : t('kb.suggest.titleNew')}
          </Typography>
          <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
        </Stack>

        <Typography variant="body2" color="text.secondary" mb={2}>
          {article
            ? t('kb.suggest.intro', { title: article.title })
            : t('kb.suggest.introNew')}
        </Typography>

        {/* Article vs document — only when not tied to an existing article */}
        {!article && !success && (
          <ToggleButtonGroup
            value={type}
            exclusive
            onChange={(_, v) => { if (v) setType(v); }}
            size="small"
            fullWidth
            sx={{ mb: 2 }}
          >
            <ToggleButton value="article">{t('kb.suggest.typeArticle')}</ToggleButton>
            <ToggleButton value="document">{t('kb.suggest.typeDocument')}</ToggleButton>
          </ToggleButtonGroup>
        )}

        {success ? (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <Alert severity="success" sx={{ mb: 2 }}>
              {t('kb.suggest.success')}
            </Alert>
            <Button variant="outlined" onClick={onClose}>{t('kb.suggest.close')}</Button>
          </Box>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}

              <TextField
                label={t('kb.suggest.text')}
                placeholder={article
                  ? t('kb.suggest.textPlaceholder')
                  : type === 'document'
                    ? t('kb.suggest.textPlaceholderDoc')
                    : t('kb.suggest.textPlaceholderNew')}
                value={text}
                onChange={(e) => setText(e.target.value)}
                multiline
                rows={4}
                fullWidth
                required
                autoFocus
                inputProps={{ maxLength: MAX_SUGGESTION_CHARS }}
              />
              <Button
                type="submit"
                variant="contained"
                color="secondary"
                size="large"
                disabled={submitting || !text.trim()}
              >
                {submitting
                  ? <Stack direction="row" spacing={1} alignItems="center">
                      <CircularProgress size={16} color="inherit" />
                      <span>{t('kb.suggest.submitting')}</span>
                    </Stack>
                  : t('kb.suggest.submit')}
              </Button>
            </Stack>
          </form>
        )}
      </Box>
    </Drawer>
  );
}
