import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Stack, Card, Chip, Skeleton, Alert,
  IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  useTheme, CircularProgress,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddCommentIcon from '@mui/icons-material/AddComment';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../contexts/AuthContext';
import { subscribeKbArticle, deleteKbArticle, toggleKbFavorite } from '../../services/kb';
import { getMfrChipSx } from '../../utils/manufacturers';
import { MONO_FONT, FADE_RISE } from '../../theme';
import { localizedKbTitle, localizedKbBody } from '../../utils/localized';
import ProseBody from './components/ProseBody';
import ArticleFormDrawer from './components/ArticleFormDrawer';
import SuggestEditDrawer from './components/SuggestEditDrawer';
import ArticleThreadDrawer from './components/ArticleThreadDrawer';

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ArticlePage() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const { t }        = useTranslation();
  const { user, userProfile, isAdmin, isServiceWriter } = useAuth();
  const theme        = useTheme();
  const isDark       = theme.palette.mode === 'dark';
  const canEdit      = isAdmin || isServiceWriter;

  const [article, setArticle] = useState(undefined); // undefined = loading, null = missing
  const [error,   setError]   = useState('');
  const [drawerOpen,    setDrawerOpen]    = useState(false);
  const [suggestOpen,   setSuggestOpen]   = useState(false);
  const [threadOpen,    setThreadOpen]    = useState(false);
  const [confirmOpen,   setConfirmOpen]   = useState(false);
  const [deleting,      setDeleting]      = useState(false);

  useEffect(() => {
    const unsub = subscribeKbArticle(
      id,
      setArticle,
      () => setError(t('kb.loadError')),
    );
    return unsub;
  }, [id, t]);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteKbArticle(article);
      navigate('/kb', { replace: true });
    } catch {
      setError(t('kb.errorDelete'));
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  const loading = article === undefined;
  const isFav   = (userProfile?.kbFavorites ?? []).includes(id);

  return (
    <Box sx={{ pb: 2, maxWidth: 760, mx: 'auto' }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/kb')}
        size="small"
        sx={{ mb: 2, color: 'text.secondary' }}
      >
        {t('kb.back')}
      </Button>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading && !error && (
        <Box>
          <Skeleton variant="text" height={44} width="70%" />
          <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 2, mt: 2 }} />
        </Box>
      )}

      {article === null && !error && (
        <Alert severity="warning">{t('kb.notFound')}</Alert>
      )}

      {article && (
        <Box sx={FADE_RISE}>
          {/* Header */}
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} mb={1} flexWrap="wrap" useFlexGap>
                <Chip
                  label={t(`kb.sections.${article.section}`)}
                  size="small"
                  variant="outlined"
                  sx={{ fontWeight: 600 }}
                />
                {(article.manufacturers ?? []).map((mfr) => (
                  <Chip key={mfr} label={mfr} size="small" sx={{ fontWeight: 600, ...getMfrChipSx(mfr, isDark) }} />
                ))}
              </Stack>
              <Typography variant="h5" fontWeight={700} sx={{ lineHeight: 1.25, overflowWrap: 'anywhere' }}>
                {localizedKbTitle(article)}
              </Typography>
              {article.updatedAt?.toDate && (
                <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                  {t('kb.updated', { date: dayjs(article.updatedAt.toDate()).format('MMM D, YYYY') })}
                </Typography>
              )}
            </Box>

            <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
              <IconButton
                onClick={() => toggleKbFavorite(user.uid, id, isFav)}
                aria-label={isFav ? t('kb.favRemove') : t('kb.favAdd')}
                sx={{ color: isFav ? 'warning.main' : undefined }}
              >
                {isFav ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
              </IconButton>
              <IconButton onClick={() => setThreadOpen(true)} aria-label={t('kb.thread.title')}>
                <ForumOutlinedIcon fontSize="small" />
              </IconButton>
              {canEdit && (
                <>
                  <IconButton onClick={() => setDrawerOpen(true)} aria-label={t('kb.edit')}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  {isAdmin && (
                    <IconButton onClick={() => setConfirmOpen(true)} aria-label={t('kb.delete')}>
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  )}
                </>
              )}
            </Stack>
          </Stack>

          {/* Body */}
          <Card sx={{ p: { xs: 2, md: 3 }, mt: 2 }}>
            <ProseBody text={localizedKbBody(article)} />
          </Card>

          {/* Attachments */}
          {(article.attachments ?? []).length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography
                variant="overline"
                sx={{ color: 'text.secondary', letterSpacing: 1, fontWeight: 600 }}
              >
                {t('kb.attachments')}
              </Typography>

              {/* Image attachments as a thumbnail grid */}
              <Box
                sx={{
                  display: 'grid', gap: 1, mt: 0.5,
                  gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
                }}
              >
                {article.attachments.filter((a) => a.contentType?.startsWith('image/')).map((a) => (
                  <Card
                    key={a.path}
                    component="a"
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ display: 'block', overflow: 'hidden', lineHeight: 0 }}
                  >
                    <Box
                      component="img"
                      src={a.url}
                      alt={a.name}
                      loading="lazy"
                      sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' }}
                    />
                  </Card>
                ))}
              </Box>

              {/* Document attachments as tappable rows (glove-sized) */}
              <Stack spacing={1} sx={{ mt: 1 }}>
                {article.attachments.filter((a) => !a.contentType?.startsWith('image/')).map((a) => (
                  <Card
                    key={a.path}
                    component="a"
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 1.5,
                      p: 1.75, textDecoration: 'none', color: 'text.primary',
                      minHeight: 56,
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                  >
                    <PictureAsPdfIcon color="error" />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>{a.name}</Typography>
                      <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                        {formatSize(a.size)}
                      </Typography>
                    </Box>
                    <OpenInNewIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </Card>
                ))}
              </Stack>
            </Box>
          )}

          {/* Suggest a change — the technician's counterpart to the office's
              edit button. Goes to the kb_suggestions review queue. */}
          <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
            <Button
              variant="outlined"
              startIcon={<AddCommentIcon />}
              onClick={() => setSuggestOpen(true)}
            >
              {t('kb.suggest.button')}
            </Button>
            <Button
              variant="outlined"
              startIcon={<ForumOutlinedIcon />}
              onClick={() => setThreadOpen(true)}
            >
              {t('kb.thread.button')}
            </Button>
          </Stack>
        </Box>
      )}

      {/* Edit drawer */}
      {article && (
        <ArticleFormDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          article={article}
        />
      )}

      {/* Suggest-a-change drawer (any active user) */}
      {article && (
        <SuggestEditDrawer
          open={suggestOpen}
          onClose={() => setSuggestOpen(false)}
          article={article}
        />
      )}

      {/* Discussion thread (right side) */}
      {article && (
        <ArticleThreadDrawer
          open={threadOpen}
          onClose={() => setThreadOpen(false)}
          article={article}
        />
      )}

      {/* Delete confirmation — admin only, detail page only */}
      <Dialog open={confirmOpen} onClose={() => !deleting && setConfirmOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('kb.deleteTitle')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2">{t('kb.deleteBody')}</Typography>
          <Typography variant="body2" fontWeight={600} sx={{ mt: 1 }}>{t('kb.deleteFinal')}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmOpen(false)} disabled={deleting}>
            {t('common.cancel')}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDelete}
            disabled={deleting}
            startIcon={deleting ? <CircularProgress size={14} color="inherit" /> : null}
          >
            {deleting ? t('kb.deleting') : t('kb.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
