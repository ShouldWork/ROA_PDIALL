import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Stack, Alert, CircularProgress, Autocomplete, Chip,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../contexts/AuthContext';
import {
  askQuestion, updateQuestion, normalizeTag,
  MAX_QUESTION_TITLE, MAX_POST_CHARS, MAX_TAGS,
} from '../../../services/qa';

/**
 * Ask a new question, or edit an existing one (`question` set). Tags are
 * free-form, offered from the tags already in use so spellings converge.
 */
export default function AskQuestionDialog({ open, onClose, existingTags = [], question = null, onCreated }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [title,  setTitle]  = useState('');
  const [body,   setBody]   = useState('');
  const [tags,   setTags]   = useState([]);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    if (open) {
      setTitle(question?.title ?? '');
      setBody(question?.body ?? '');
      setTags(question?.tags ?? []);
      setError('');
    }
  }, [open, question]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    setError('');
    try {
      if (question) {
        await updateQuestion(question.id, { title, body, tags });
        onClose();
      } else {
        const id = await askQuestion({ title, body, tags, author: user });
        onClose();
        onCreated?.(id);
      }
    } catch {
      setError(t('qa.ask.error'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>{question ? t('qa.ask.editTitle') : t('qa.ask.title')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label={t('qa.ask.questionTitle')}
              placeholder={t('qa.ask.questionTitlePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              size="small"
              fullWidth
              required
              autoFocus={!question}
              inputProps={{ maxLength: MAX_QUESTION_TITLE }}
            />
            <TextField
              label={t('qa.ask.body')}
              placeholder={t('qa.ask.bodyPlaceholder')}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              multiline
              rows={5}
              fullWidth
              required
              inputProps={{ maxLength: MAX_POST_CHARS }}
            />
            <Autocomplete
              multiple
              freeSolo
              options={existingTags}
              value={tags}
              onChange={(_, value) => {
                const clean = [...new Set(value.map(normalizeTag).filter(Boolean))];
                setTags(clean.slice(0, MAX_TAGS));
              }}
              renderTags={(value, getTagProps) =>
                value.map((tag, index) => (
                  <Chip size="small" label={tag} {...getTagProps({ index })} key={tag} />
                ))
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={t('qa.ask.tags')}
                  placeholder={t('qa.ask.tagsPlaceholder')}
                  size="small"
                  helperText={t('qa.ask.tagsHint', { max: MAX_TAGS })}
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || !title.trim() || !body.trim()}
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
          >
            {question ? t('common.save') : t('qa.ask.submit')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
