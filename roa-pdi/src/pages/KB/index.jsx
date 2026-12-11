import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Tabs, Tab, Button, Skeleton, Alert, Stack, Card,
  CardActionArea, Chip, Fab, TextField, InputAdornment, useTheme,
  Badge, IconButton, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AddCommentIcon from '@mui/icons-material/AddComment';
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import SearchIcon from '@mui/icons-material/Search';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import BuildOutlinedIcon from '@mui/icons-material/BuildOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useAuth } from '../../contexts/AuthContext';
import useSlashFocus from '../../hooks/useSlashFocus';
import { subscribeKbArticles, subscribeKbSuggestions, toggleKbFavorite, KB_SECTIONS } from '../../services/kb';
import { getMfrChipSx } from '../../utils/manufacturers';
import { localizedKbTitle, localizedKbBody } from '../../utils/localized';
import { MONO_FONT, FADE_RISE } from '../../theme';
import ArticleFormDrawer from './components/ArticleFormDrawer';
import SuggestEditDrawer from './components/SuggestEditDrawer';
import KbSuggestionQueue from './components/KbSuggestionQueue';

const SECTION_ICONS = {
  reference:       MenuBookIcon,
  troubleshooting: BuildOutlinedIcon,
  manuals:         DescriptionOutlinedIcon,
  rnd:             ScienceOutlinedIcon,
};

/** First line of the body that is actual prose, for the card snippet. */
function snippet(body) {
  for (const raw of (body ?? '').split('\n')) {
    const line = raw.trim().replace(/^##\s+|^[-*]\s+|^\d+[.)]\s+/, '');
    if (line) return line;
  }
  return '';
}

export default function KBPage() {
  const { user, userProfile, isAdmin, isServiceWriter } = useAuth();
  const { t }        = useTranslation();
  const navigate     = useNavigate();
  const theme        = useTheme();
  const isDark       = theme.palette.mode === 'dark';
  const canEdit      = isAdmin || isServiceWriter;

  const [articles, setArticles] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  // null = grouped landing page; 0 = All; 1.. = KB_SECTIONS
  const [activeTab,  setActiveTab]  = useState(null);
  const [favOnly,    setFavOnly]    = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [queueOpen,   setQueueOpen]   = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const searchRef = useSlashFocus();

  useEffect(() => {
    const unsub = subscribeKbArticles(
      (list) => { setArticles(list); setLoading(false); },
      ()     => { setError(t('kb.loadError')); setLoading(false); },
    );
    return unsub;
  }, [t]);

  // Pending-suggestion badge — office only (rules deny technicians the read).
  useEffect(() => {
    if (!canEdit) return undefined;
    return subscribeKbSuggestions(setSuggestions);
  }, [canEdit]);

  // Searching from the landing page searches everything.
  const isHome  = activeTab === null && !searchTerm.trim();
  const effTab  = activeTab ?? 0;
  const section = effTab === 0 ? null : KB_SECTIONS[effTab - 1];

  const favorites = userProfile?.kbFavorites ?? [];
  const favCount  = useMemo(
    () => articles.filter((a) => favorites.includes(a.id)).length,
    [articles, favorites],
  );

  const visible = useMemo(() => {
    let list = section ? articles.filter((a) => a.section === section) : articles;
    if (favOnly) list = list.filter((a) => favorites.includes(a.id));
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      list = list.filter((a) =>
        [a.title, a.title_es, a.body, a.body_es]
          .some((field) => (field ?? '').toLowerCase().includes(term)));
    }
    return list;
  }, [articles, section, searchTerm, favOnly, favorites]);

  const openNew = useCallback(() => setDrawerOpen(true), []);

  return (
    <Box sx={{ pb: 2 }}>
      {/* Page header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h5" fontWeight={700}>{t('kb.title')}</Typography>
          <Typography variant="body2" color="text.secondary">{t('kb.subtitle')}</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          {/* Pending suggestions from the shop floor */}
          {canEdit && (
            <Tooltip title={t('kb.queue.title')}>
              <IconButton onClick={() => setQueueOpen(true)} aria-label={t('kb.queue.title')}>
                <Badge badgeContent={suggestions.length} color="error" max={99}>
                  <RateReviewOutlinedIcon />
                </Badge>
              </IconButton>
            </Tooltip>
          )}
          {/* Everyone can request an article or document */}
          <Button
            variant="outlined"
            startIcon={<AddCommentIcon />}
            onClick={() => setSuggestOpen(true)}
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            {t('kb.suggest.buttonNew')}
          </Button>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={openNew}
              size="large"
              sx={{ display: { xs: 'none', md: 'inline-flex' } }}
            >
              {t('kb.newArticle')}
            </Button>
          )}
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Search — always on top, works from the landing page too */}
      {!loading && (
        <TextField
          size="small"
          placeholder={t('kb.search')}
          inputProps={{ 'aria-label': t('kb.searchAria') }}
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
          sx={{ maxWidth: 420, width: '100%', mb: 2 }}
        />
      )}

      {/* Landing page: pick a group first (glove-sized cards) */}
      {!loading && isHome && (
        <Box sx={FADE_RISE}>
          {favCount > 0 && (
            <Card sx={{ mb: 1.5 }}>
              <CardActionArea
                onClick={() => { setFavOnly(true); setActiveTab(0); }}
                sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'flex-start' }}
              >
                <StarIcon sx={{ fontSize: 32, color: 'warning.main' }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle1" fontWeight={700}>{t('kb.favorites')}</Typography>
                  <Typography variant="body2" color="text.secondary">{t('kb.home.favorites')}</Typography>
                </Box>
                <Typography variant="h6" sx={{ fontFamily: MONO_FONT, color: 'text.secondary', fontWeight: 600 }}>
                  {favCount}
                </Typography>
                <ArrowForwardIcon sx={{ color: 'text.secondary' }} />
              </CardActionArea>
            </Card>
          )}
          <Box
            sx={{
              display: 'grid', gap: 1.5,
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            }}
          >
            {KB_SECTIONS.map((sec, idx) => {
              const Icon  = SECTION_ICONS[sec];
              const count = articles.filter((a) => a.section === sec).length;
              return (
                <Card key={sec}>
                  <CardActionArea
                    onClick={() => setActiveTab(idx + 1)}
                    sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'flex-start' }}
                  >
                    <Icon sx={{ fontSize: 40, color: 'primary.main' }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.2 }}>
                        {t(`kb.sections.${sec}`)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t(`kb.home.${sec}`)}
                      </Typography>
                    </Box>
                    <Typography
                      variant="h6"
                      sx={{ fontFamily: MONO_FONT, color: 'text.secondary', fontWeight: 600 }}
                    >
                      {count}
                    </Typography>
                    <ArrowForwardIcon sx={{ color: 'text.secondary' }} />
                  </CardActionArea>
                </Card>
              );
            })}
          </Box>
          <Button
            onClick={() => setActiveTab(0)}
            size="small"
            sx={{ mt: 1.5, color: 'text.secondary' }}
          >
            {t('kb.home.all', { count: articles.length })}
          </Button>
        </Box>
      )}

      {/* Back to groups + favorites filter */}
      {!isHome && !loading && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            size="small"
            sx={{ color: 'text.secondary' }}
            onClick={() => { setActiveTab(null); setFavOnly(false); setSearchTerm(''); }}
          >
            {t('kb.home.back')}
          </Button>
          <Chip
            icon={favOnly ? <StarIcon sx={{ fontSize: 16 }} /> : <StarBorderIcon sx={{ fontSize: 16 }} />}
            label={`${t('kb.favorites')} (${favCount})`}
            size="small"
            clickable
            color={favOnly ? 'warning' : 'default'}
            variant={favOnly ? 'filled' : 'outlined'}
            onClick={() => setFavOnly((v) => !v)}
          />
        </Stack>
      )}

      {/* Section tabs with counts */}
      {!isHome && (
      <Card sx={{ mb: 2 }}>
        <Tabs
          value={effTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ px: 1, '& .MuiTab-root': { minWidth: 'unset', fontSize: 13, px: 2 } }}
        >
          {[null, ...KB_SECTIONS].map((sec, idx) => {
            const count = sec
              ? articles.filter((a) => a.section === sec).length
              : articles.length;
            return (
              <Tab
                key={sec ?? 'all'}
                label={
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <span>{sec ? t(`kb.sections.${sec}`) : t('kb.allSections')}</span>
                    <Typography
                      variant="caption"
                      sx={{
                        bgcolor: 'action.selected', borderRadius: 10, px: 0.75,
                        lineHeight: '18px', fontWeight: 600, fontSize: 11,
                        fontFamily: MONO_FONT,
                      }}
                    >
                      {count}
                    </Typography>
                  </Stack>
                }
                value={idx}
              />
            );
          })}
        </Tabs>
      </Card>
      )}

      {/* Loading skeletons */}
      {loading && (
        <Box>
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} variant="rectangular" height={96} sx={{ borderRadius: 2, mb: 1 }} />
          ))}
        </Box>
      )}

      {/* Article cards */}
      {!loading && !isHome && (
        <Box
          key={`${activeTab}-${searchTerm}`}
          sx={{
            ...FADE_RISE,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' },
            gap: 1.5,
          }}
        >
          {visible.map((article) => {
            const body = localizedKbBody(article);
            const attachmentCount = article.attachments?.length ?? 0;
            return (
              <Card key={article.id}>
                <CardActionArea
                  onClick={() => navigate(`/kb/${article.id}`)}
                  sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}
                >
                  <Stack direction="row" spacing={0.75} mb={1} flexWrap="wrap" useFlexGap alignItems="center">
                    <Chip
                      label={t(`kb.sections.${article.section}`)}
                      size="small"
                      variant="outlined"
                      sx={{ fontWeight: 600 }}
                    />
                    {(article.manufacturers ?? []).map((mfr) => (
                      <Chip key={mfr} label={mfr} size="small" sx={{ fontWeight: 600, ...getMfrChipSx(mfr, isDark) }} />
                    ))}
                    <Box sx={{ flex: 1 }} />
                    <IconButton
                      size="small"
                      component="span"
                      aria-label={favorites.includes(article.id) ? t('kb.favRemove') : t('kb.favAdd')}
                      sx={{ p: 0.25, color: favorites.includes(article.id) ? 'warning.main' : 'text.disabled' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        toggleKbFavorite(user.uid, article.id, favorites.includes(article.id));
                      }}
                    >
                      {favorites.includes(article.id)
                        ? <StarIcon sx={{ fontSize: 18 }} />
                        : <StarBorderIcon sx={{ fontSize: 18 }} />}
                    </IconButton>
                  </Stack>

                  <Typography variant="subtitle1" fontWeight={600} sx={{ lineHeight: 1.3, mb: 0.5 }}>
                    {localizedKbTitle(article)}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mb: 1, flex: 1,
                      display: '-webkit-box', WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    }}
                  >
                    {snippet(body)}
                  </Typography>

                  <Stack direction="row" alignItems="center" spacing={1.5}>
                    {attachmentCount > 0 && (
                      <Stack direction="row" alignItems="center" spacing={0.25}>
                        <AttachFileIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {attachmentCount}
                        </Typography>
                      </Stack>
                    )}
                    {article.updatedAt?.toDate && (
                      <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                        {dayjs(article.updatedAt.toDate()).format('MMM D, YYYY')}
                      </Typography>
                    )}
                  </Stack>
                </CardActionArea>
              </Card>
            );
          })}
        </Box>
      )}

      {/* Empty states: say what to do */}
      {!loading && !error && !isHome && visible.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 4, textAlign: 'center' }}>
          {searchTerm.trim()
            ? t('kb.emptySearch')
            : canEdit ? t('kb.emptyCreate') : t('kb.empty')}
        </Typography>
      )}

      {/* New article FAB (phones) — suggest FAB for the shop floor */}
      {canEdit ? (
        <Fab
          color="primary"
          onClick={openNew}
          aria-label={t('kb.newArticle')}
          sx={{
            position: 'fixed', bottom: { xs: 80, md: 24 }, right: 16,
            zIndex: 1200, display: { xs: 'flex', md: 'none' },
          }}
        >
          <AddIcon />
        </Fab>
      ) : (
        <Fab
          color="secondary"
          size="medium"
          onClick={() => setSuggestOpen(true)}
          aria-label={t('kb.suggest.buttonNew')}
          sx={{
            position: 'fixed', bottom: { xs: 80, md: 24 }, right: 16,
            zIndex: 1200, display: { xs: 'flex', md: 'none' },
          }}
        >
          <AddCommentIcon />
        </Fab>
      )}

      <ArticleFormDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        article={null}
        defaultSection={section}
      />

      {/* Suggest a new article / topic (technicians) */}
      <SuggestEditDrawer
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        article={null}
      />

      {/* Office review queue */}
      {canEdit && (
        <KbSuggestionQueue
          open={queueOpen}
          onClose={() => setQueueOpen(false)}
          suggestions={suggestions}
        />
      )}
    </Box>
  );
}
