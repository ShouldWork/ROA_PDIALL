import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Stack, Card, CardActionArea, Chip, Fab,
  TextField, InputAdornment, Skeleton, Alert, IconButton,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import SearchIcon from '@mui/icons-material/Search';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../contexts/AuthContext';
import useSlashFocus from '../../hooks/useSlashFocus';
import { subscribeQuestions, toggleQuestionUpvote } from '../../services/qa';
import { MONO_FONT, FADE_RISE } from '../../theme';
import AskQuestionDialog from './components/AskQuestionDialog';
import NotificationSettingsDialog from './components/NotificationSettingsDialog';

/** All tags in use, most used first. */
export function collectTags(questions) {
  const counts = new Map();
  for (const q of questions) {
    for (const tag of q.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
}

export default function QABoard() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter,  setTagFilter]  = useState(null);
  const [sort,       setSort]       = useState('latest'); // latest | top
  const [askOpen,    setAskOpen]    = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const searchRef = useSlashFocus();

  useEffect(() => {
    const unsub = subscribeQuestions(
      (list) => { setQuestions(list); setLoading(false); },
      ()     => { setError(t('qa.loadError')); setLoading(false); },
    );
    return unsub;
  }, [t]);

  const allTags = useMemo(() => collectTags(questions), [questions]);

  const visible = useMemo(() => {
    let list = questions;
    if (tagFilter) list = list.filter((q) => (q.tags ?? []).includes(tagFilter));
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      list = list.filter((q) =>
        [q.title, q.body, ...(q.tags ?? [])]
          .some((field) => (field ?? '').toLowerCase().includes(term)));
    }
    if (sort === 'top') {
      list = [...list].sort((a, b) => (b.upvotes?.length ?? 0) - (a.upvotes?.length ?? 0));
    }
    return list;
  }, [questions, tagFilter, searchTerm, sort]);

  function handleVote(e, q) {
    e.stopPropagation();
    e.preventDefault();
    toggleQuestionUpvote(q.id, user.uid, (q.upvotes ?? []).includes(user.uid))
      .catch(() => setError(t('qa.voteError')));
  }

  return (
    <Box sx={{ pb: 2 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h5" fontWeight={700}>{t('qa.title')}</Typography>
          <Typography variant="body2" color="text.secondary">{t('qa.subtitle')}</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
          <IconButton onClick={() => setNotifyOpen(true)} aria-label={t('qa.notify.title')}>
            <NotificationsNoneIcon />
          </IconButton>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setAskOpen(true)}
            size="large"
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            {t('qa.ask.button')}
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}

      {/* Search + sort */}
      {!loading && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, flexWrap: 'wrap', rowGap: 1 }}>
          <TextField
            size="small"
            placeholder={t('qa.search')}
            inputProps={{ 'aria-label': t('qa.searchAria') }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            inputRef={searchRef}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
            sx={{ maxWidth: 360, width: '100%' }}
          />
          <Chip
            label={t('qa.sortLatest')}
            size="small"
            clickable
            variant={sort === 'latest' ? 'filled' : 'outlined'}
            color={sort === 'latest' ? 'primary' : 'default'}
            onClick={() => setSort('latest')}
          />
          <Chip
            label={t('qa.sortTop')}
            size="small"
            clickable
            variant={sort === 'top' ? 'filled' : 'outlined'}
            color={sort === 'top' ? 'primary' : 'default'}
            onClick={() => setSort('top')}
          />
        </Stack>
      )}

      {/* Tag filter */}
      {!loading && allTags.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 2 }}>
          {allTags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              size="small"
              clickable
              variant={tagFilter === tag ? 'filled' : 'outlined'}
              color={tagFilter === tag ? 'secondary' : 'default'}
              onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
            />
          ))}
        </Box>
      )}

      {/* Loading */}
      {loading && (
        <Box>
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} variant="rectangular" height={88} sx={{ borderRadius: 2, mb: 1 }} />
          ))}
        </Box>
      )}

      {/* Question list */}
      {!loading && (
        <Stack spacing={1.25} sx={FADE_RISE} key={`${tagFilter}-${searchTerm}-${sort}`}>
          {visible.map((q) => {
            const votes    = q.upvotes?.length ?? 0;
            const hasVoted = (q.upvotes ?? []).includes(user.uid);
            return (
              <Card key={q.id}>
                <CardActionArea onClick={() => navigate(`/qa/${q.id}`)} sx={{ p: 0 }}>
                  <Stack direction="row" spacing={1.5} sx={{ p: 2, alignItems: 'flex-start' }}>
                    {/* Vote column */}
                    <Stack alignItems="center" sx={{ minWidth: 40, flexShrink: 0 }}>
                      <IconButton
                        size="small"
                        onClick={(e) => handleVote(e, q)}
                        color={hasVoted ? 'primary' : 'default'}
                        aria-label={t('qa.upvote')}
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </IconButton>
                      <Typography variant="body2" fontWeight={700} sx={{ fontFamily: MONO_FONT }}>
                        {votes}
                      </Typography>
                    </Stack>

                    {/* Content */}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle1" fontWeight={600} sx={{ lineHeight: 1.3 }}>
                          {q.title}
                        </Typography>
                        {q.status === 'answered' && (
                          <Chip
                            icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
                            label={t('qa.answered')}
                            size="small"
                            color="success"
                            sx={{ height: 20, fontSize: 11, fontWeight: 600 }}
                          />
                        )}
                      </Stack>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          mt: 0.25,
                          display: '-webkit-box', WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        }}
                      >
                        {q.body}
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center" mt={0.75} flexWrap="wrap" useFlexGap>
                        {(q.tags ?? []).map((tag) => (
                          <Chip key={tag} label={tag} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                        ))}
                        <Stack direction="row" spacing={0.4} alignItems="center">
                          <ChatBubbleOutlineIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                          <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                            {q.replyCount ?? 0}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {[q.authorName, q.lastActivityAt?.toDate && dayjs(q.lastActivityAt.toDate()).format('MMM D')]
                            .filter(Boolean).join(' · ')}
                        </Typography>
                      </Stack>
                    </Box>
                  </Stack>
                </CardActionArea>
              </Card>
            );
          })}
        </Stack>
      )}

      {/* Empty states */}
      {!loading && !error && visible.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 4, textAlign: 'center' }}>
          {searchTerm.trim() || tagFilter ? t('qa.emptySearch') : t('qa.empty')}
        </Typography>
      )}

      {/* Ask FAB (phones) */}
      <Fab
        color="primary"
        onClick={() => setAskOpen(true)}
        aria-label={t('qa.ask.button')}
        sx={{
          position: 'fixed', bottom: { xs: 80, md: 24 }, right: 16,
          zIndex: 1200, display: { xs: 'flex', md: 'none' },
        }}
      >
        <AddIcon />
      </Fab>

      <AskQuestionDialog
        open={askOpen}
        onClose={() => setAskOpen(false)}
        existingTags={allTags}
        onCreated={(id) => navigate(`/qa/${id}`)}
      />

      <NotificationSettingsDialog
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
      />
    </Box>
  );
}
