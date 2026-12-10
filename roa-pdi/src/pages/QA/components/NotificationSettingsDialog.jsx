import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, IconButton, Stack, Switch,
  FormControlLabel, Typography, Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { doc, updateDoc } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { db } from '../../../firebase';
import { useAuth } from '../../../contexts/AuthContext';

/**
 * Per-user email notification toggles for the Q & A board, stored on the
 * user's own profile (the rules allow self-updating exactly these fields).
 * Replies to your own question default ON; new-question alerts default OFF.
 */
export default function NotificationSettingsDialog({ open, onClose }) {
  const { user, userProfile } = useAuth();
  const { t } = useTranslation();
  const [error, setError] = useState('');

  const [newQuestions, setNewQuestions] = useState(false);
  const [replies,      setReplies]      = useState(true);

  useEffect(() => {
    if (open) {
      setNewQuestions(userProfile?.notifyQaQuestions === true);
      setReplies(userProfile?.notifyQaReplies !== false);
      setError('');
    }
  }, [open, userProfile]);

  async function save(field, value) {
    try {
      await updateDoc(doc(db, 'users', user.uid), { [field]: value });
    } catch {
      setError(t('qa.notify.error'));
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        {t('qa.notify.title')}
        <IconButton onClick={onClose} size="small" sx={{ position: 'absolute', right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pb: 3 }}>
        <Typography variant="body2" color="text.secondary" mb={1.5}>
          {t('qa.notify.intro', { email: userProfile?.email ?? '' })}
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
        <Stack spacing={0.5}>
          <FormControlLabel
            control={
              <Switch
                checked={replies}
                onChange={(e) => { setReplies(e.target.checked); save('notifyQaReplies', e.target.checked); }}
              />
            }
            label={t('qa.notify.replies')}
          />
          <FormControlLabel
            control={
              <Switch
                checked={newQuestions}
                onChange={(e) => { setNewQuestions(e.target.checked); save('notifyQaQuestions', e.target.checked); }}
              />
            }
            label={t('qa.notify.newQuestions')}
          />
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
