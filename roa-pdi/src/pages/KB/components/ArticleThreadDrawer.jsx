import { useState, useEffect, useRef } from 'react';
import {
  Drawer, Box, Typography, Stack, IconButton, TextField, Avatar,
  CircularProgress, Alert, Card,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../../contexts/AuthContext';
import {
  subscribeArticleComments, addArticleComment, deleteArticleComment,
  MAX_COMMENT_CHARS,
} from '../../../services/kb';
import { MONO_FONT } from '../../../theme';

/**
 * Right-side discussion thread for one KB article. Chronological comments,
 * any active user posts; office or the comment's author deletes.
 */
export default function ArticleThreadDrawer({ open, onClose, article }) {
  const { user, isAdmin, isServiceWriter } = useAuth();
  const isOffice = isAdmin || isServiceWriter;
  const { t } = useTranslation();

  const [comments, setComments] = useState([]);
  const [loaded,   setLoaded]   = useState(false);
  const [text,     setText]     = useState('');
  const [sending,  setSending]  = useState(false);
  const [error,    setError]    = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const unsub = subscribeArticleComments(
      article.id,
      (list) => { setComments(list); setLoaded(true); },
      ()     => { setError(t('kb.thread.loadError')); setLoaded(true); },
    );
    return unsub;
  }, [open, article.id, t]);

  // Keep the newest comment in view.
  useEffect(() => {
    if (open && loaded) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [open, loaded, comments.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      await addArticleComment(article.id, text, user);
      setText('');
    } catch {
      setError(t('kb.thread.sendError'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 400 }, display: 'flex', flexDirection: 'column' } }}
    >
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ p: 2, pb: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={700}>{t('kb.thread.title')}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block">
            {article.title}
          </Typography>
        </Box>
        <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
      </Stack>

      {/* Comments */}
      <Box sx={{ flex: 1, overflowY: 'auto', px: 2, pb: 1 }}>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}

        {!loaded && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={22} />
          </Box>
        )}

        {loaded && comments.length === 0 && !error && (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            {t('kb.thread.empty')}
          </Typography>
        )}

        <Stack spacing={1}>
          {comments.map((c) => (
            <Card key={c.id} variant="outlined" sx={{ p: 1.25 }}>
              <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                <Avatar src={c.authorPhoto} sx={{ width: 20, height: 20, fontSize: 11 }}>
                  {c.authorName?.[0]}
                </Avatar>
                <Typography variant="caption" fontWeight={600} sx={{ flex: 1 }} noWrap>
                  {c.authorName}
                </Typography>
                <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                  {c.createdAt?.toDate ? dayjs(c.createdAt.toDate()).format('MMM D, h:mm A') : ''}
                </Typography>
                {(isOffice || c.authorId === user.uid) && (
                  <IconButton
                    size="small"
                    sx={{ p: 0.25 }}
                    onClick={() => deleteArticleComment(article.id, c.id)
                      .catch(() => setError(t('kb.thread.deleteError')))}
                    aria-label={t('kb.thread.delete')}
                  >
                    <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                )}
              </Stack>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {c.body}
              </Typography>
            </Card>
          ))}
        </Stack>
        <div ref={bottomRef} />
      </Box>

      {/* Composer */}
      <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <form onSubmit={handleSend} noValidate>
          <Stack direction="row" spacing={1} alignItems="flex-end">
            <TextField
              placeholder={t('kb.thread.placeholder')}
              value={text}
              onChange={(e) => setText(e.target.value)}
              multiline
              maxRows={5}
              fullWidth
              size="small"
              inputProps={{ maxLength: MAX_COMMENT_CHARS }}
            />
            <IconButton
              type="submit"
              color="primary"
              disabled={sending || !text.trim()}
              aria-label={t('kb.thread.send')}
              sx={{ mb: 0.25 }}
            >
              {sending ? <CircularProgress size={18} /> : <SendIcon />}
            </IconButton>
          </Stack>
        </form>
      </Box>
    </Drawer>
  );
}
