import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Stack, Card, Chip, Skeleton, Alert, Avatar,
  IconButton, TextField, CircularProgress, Tooltip, Dialog, DialogTitle,
  DialogContent, DialogActions,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import SendIcon from '@mui/icons-material/Send';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../contexts/AuthContext';
import {
  subscribeQuestion, subscribeReplies, addReply, deleteReply, deleteQuestion,
  toggleQuestionUpvote, toggleReplyUpvote, acceptAnswer, MAX_POST_CHARS,
} from '../../services/qa';
import { MONO_FONT, FADE_RISE } from '../../theme';
import AskQuestionDialog from './components/AskQuestionDialog';
import { collectTags } from './index';

function formatWhen(ts) {
  return ts?.toDate ? dayjs(ts.toDate()).format('MMM D, h:mm A') : '';
}

function VoteColumn({ votes, hasVoted, onVote, label }) {
  return (
    <Stack alignItems="center" sx={{ minWidth: 40, flexShrink: 0 }}>
      <IconButton size="small" onClick={onVote} color={hasVoted ? 'primary' : 'default'} aria-label={label}>
        <ArrowUpwardIcon fontSize="small" />
      </IconButton>
      <Typography variant="body2" fontWeight={700} sx={{ fontFamily: MONO_FONT }}>
        {votes}
      </Typography>
    </Stack>
  );
}

export default function QuestionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user, isAdmin, isServiceWriter } = useAuth();
  const isOffice = isAdmin || isServiceWriter;

  const [question, setQuestion] = useState(undefined); // undefined=loading, null=missing
  const [replies,  setReplies]  = useState([]);
  const [error,    setError]    = useState('');
  const [reply,    setReply]    = useState('');
  const [sending,  setSending]  = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const unsubQ = subscribeQuestion(id, setQuestion, () => setError(t('qa.loadError')));
    const unsubR = subscribeReplies(id, setReplies, () => {});
    return () => { unsubQ(); unsubR(); };
  }, [id, t]);

  const isAuthor   = question && question.authorId === user.uid;
  const canModerate = isAuthor || isOffice;

  // Accepted reply pinned first, the rest chronological.
  const ordered = useMemo(() => {
    if (!question?.acceptedReplyId) return replies;
    const accepted = replies.filter((r) => r.id === question.acceptedReplyId);
    return [...accepted, ...replies.filter((r) => r.id !== question.acceptedReplyId)];
  }, [replies, question?.acceptedReplyId]);

  async function handleReply(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      await addReply(id, reply, user);
      setReply('');
    } catch {
      setError(t('qa.replyError'));
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteQuestion() {
    setDeleting(true);
    try {
      await deleteQuestion(id);
      navigate('/qa', { replace: true });
    } catch {
      setError(t('qa.deleteError'));
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const loading = question === undefined;

  return (
    <Box sx={{ pb: 2, maxWidth: 760, mx: 'auto' }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/qa')}
        size="small"
        sx={{ mb: 2, color: 'text.secondary' }}
      >
        {t('qa.back')}
      </Button>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}

      {loading && !error && (
        <Box>
          <Skeleton variant="text" height={40} width="70%" />
          <Skeleton variant="rectangular" height={140} sx={{ borderRadius: 2, mt: 2 }} />
        </Box>
      )}

      {question === null && !error && (
        <Alert severity="warning">{t('qa.notFound')}</Alert>
      )}

      {question && (
        <Box sx={FADE_RISE}>
          {/* Question */}
          <Card sx={{ p: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <VoteColumn
                votes={question.upvotes?.length ?? 0}
                hasVoted={(question.upvotes ?? []).includes(user.uid)}
                onVote={() =>
                  toggleQuestionUpvote(id, user.uid, (question.upvotes ?? []).includes(user.uid))
                    .catch(() => setError(t('qa.voteError')))}
                label={t('qa.upvote')}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.3 }}>
                    {question.title}
                  </Typography>
                  {question.status === 'answered' && (
                    <Chip
                      icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
                      label={t('qa.answered')}
                      size="small"
                      color="success"
                      sx={{ height: 20, fontSize: 11, fontWeight: 600 }}
                    />
                  )}
                </Stack>
                <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {question.body}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" mt={1.25} flexWrap="wrap" useFlexGap>
                  {(question.tags ?? []).map((tag) => (
                    <Chip key={tag} label={tag} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                  ))}
                  <Avatar src={question.authorPhoto} sx={{ width: 20, height: 20, fontSize: 11 }}>
                    {question.authorName?.[0]}
                  </Avatar>
                  <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                    {[question.authorName, formatWhen(question.createdAt)].filter(Boolean).join(' · ')}
                  </Typography>
                </Stack>
              </Box>

              {/* Author / office actions */}
              {canModerate && (
                <Stack direction="row" spacing={0} sx={{ flexShrink: 0 }}>
                  {isAuthor && (
                    <IconButton size="small" onClick={() => setEditOpen(true)} aria-label={t('qa.edit')}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  )}
                  <IconButton size="small" onClick={() => setConfirmDelete(true)} aria-label={t('qa.delete')}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Stack>
              )}
            </Stack>
          </Card>

          {/* Replies */}
          <Typography
            variant="overline"
            sx={{ color: 'text.secondary', letterSpacing: 1, fontWeight: 600, mt: 2, display: 'block' }}
          >
            {t('qa.replies', { count: replies.length })}
          </Typography>

          <Stack spacing={1} mt={0.5}>
            {ordered.map((r) => {
              const isAccepted = r.id === question.acceptedReplyId;
              const rVotes     = r.upvotes?.length ?? 0;
              const rVoted     = (r.upvotes ?? []).includes(user.uid);
              return (
                <Card
                  key={r.id}
                  variant="outlined"
                  sx={isAccepted ? {
                    borderColor: 'success.main',
                    bgcolor: (th) => th.palette.mode === 'dark' ? 'success.dark' : 'success.light',
                    '& .MuiTypography-root': { color: 'text.primary' },
                    opacity: 0.97,
                  } : undefined}
                >
                  <Stack direction="row" spacing={1.5} sx={{ p: 1.5, alignItems: 'flex-start' }}>
                    <VoteColumn
                      votes={rVotes}
                      hasVoted={rVoted}
                      onVote={() => toggleReplyUpvote(id, r.id, user.uid, rVoted)
                        .catch(() => setError(t('qa.voteError')))}
                      label={t('qa.upvote')}
                    />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      {isAccepted && (
                        <Stack direction="row" spacing={0.5} alignItems="center" mb={0.5}>
                          <CheckCircleIcon color="success" sx={{ fontSize: 16 }} />
                          <Typography variant="caption" fontWeight={700} color="success.main">
                            {t('qa.acceptedAnswer')}
                          </Typography>
                        </Stack>
                      )}
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {r.body}
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center" mt={0.75}>
                        <Avatar src={r.authorPhoto} sx={{ width: 18, height: 18, fontSize: 10 }}>
                          {r.authorName?.[0]}
                        </Avatar>
                        <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {[r.authorName, formatWhen(r.createdAt)].filter(Boolean).join(' · ')}
                        </Typography>
                      </Stack>
                    </Box>
                    <Stack direction="row" spacing={0} sx={{ flexShrink: 0 }}>
                      {canModerate && (
                        <Tooltip title={isAccepted ? t('qa.unaccept') : t('qa.accept')}>
                          <IconButton
                            size="small"
                            color={isAccepted ? 'success' : 'default'}
                            onClick={() => acceptAnswer(id, isAccepted ? null : r.id)
                              .catch(() => setError(t('qa.acceptError')))}
                          >
                            {isAccepted
                              ? <CheckCircleIcon fontSize="small" />
                              : <CheckCircleOutlineIcon fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                      )}
                      {(isOffice || r.authorId === user.uid) && (
                        <IconButton
                          size="small"
                          onClick={() => deleteReply(id, r.id).catch(() => setError(t('qa.deleteError')))}
                          aria-label={t('qa.delete')}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Stack>
                  </Stack>
                </Card>
              );
            })}
          </Stack>

          {replies.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, textAlign: 'center' }}>
              {t('qa.noReplies')}
            </Typography>
          )}

          {/* Reply composer */}
          <Card sx={{ p: 1.5, mt: 2 }}>
            <form onSubmit={handleReply} noValidate>
              <Stack direction="row" spacing={1} alignItems="flex-end">
                <TextField
                  placeholder={t('qa.replyPlaceholder')}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  multiline
                  maxRows={6}
                  fullWidth
                  size="small"
                  inputProps={{ maxLength: MAX_POST_CHARS }}
                />
                <IconButton
                  type="submit"
                  color="primary"
                  disabled={sending || !reply.trim()}
                  aria-label={t('qa.reply')}
                  sx={{ mb: 0.25 }}
                >
                  {sending ? <CircularProgress size={18} /> : <SendIcon />}
                </IconButton>
              </Stack>
            </form>
          </Card>
        </Box>
      )}

      {/* Edit (author only) */}
      {question && (
        <AskQuestionDialog
          open={editOpen}
          onClose={() => setEditOpen(false)}
          question={question}
          existingTags={collectTags([question])}
        />
      )}

      {/* Delete confirmation */}
      <Dialog open={confirmDelete} onClose={() => !deleting && setConfirmDelete(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('qa.deleteTitle')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2">{t('qa.deleteBody')}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmDelete(false)} disabled={deleting}>
            {t('common.cancel')}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteQuestion}
            disabled={deleting}
            startIcon={deleting ? <CircularProgress size={14} color="inherit" /> : null}
          >
            {t('qa.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
