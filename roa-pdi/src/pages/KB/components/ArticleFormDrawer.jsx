import { useState, useEffect, useRef } from 'react';
import {
  Drawer, Box, Typography, TextField, Button, Stack, IconButton, Alert,
  CircularProgress, Checkbox, FormControlLabel, FormGroup, FormLabel,
  FormControl, Select, MenuItem, LinearProgress,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ImageIcon from '@mui/icons-material/Image';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../contexts/AuthContext';
import {
  KB_SECTIONS, MAX_ATTACHMENTS, newKbArticleRef,
  createKbArticle, updateKbArticle, uploadKbAttachment, deleteKbAttachment,
} from '../../../services/kb';

const EMPTY_FORM = {
  section:       'reference',
  manufacturers: [],
  title:    '',
  title_es: '',
  body:     '',
  body_es:  '',
};

/**
 * Right-side drawer for adding or editing a KB article (admin + service
 * writer). Attachments upload immediately into kb/{articleId}/ — for a new
 * article the doc ref is pre-created so uploads have a stable folder, and
 * files added in a session that ends in Cancel are deleted again. Removing
 * a pre-existing attachment is applied on Save, so Cancel never loses files.
 */
export default function ArticleFormDrawer({ open, onClose, article, defaultSection = null }) {
  const { t }    = useTranslation();
  const { user } = useAuth();

  const [form,        setForm]        = useState(EMPTY_FORM);
  const [attachments, setAttachments] = useState([]);
  const [draftRef,    setDraftRef]    = useState(null); // only for new articles
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [uploadPct,   setUploadPct]   = useState(null); // null = not uploading

  // Paths uploaded in THIS session (safe to hard-delete on cancel) and
  // pre-existing paths marked for removal (deleted only on save).
  const addedPaths   = useRef(new Set());
  const removedPaths = useRef(new Set());
  const fileInputRef = useRef(null);

  // Populate when the drawer opens (same pattern as ItemFormDrawer)
  useEffect(() => {
    if (open) {
      setForm(article
        ? {
            section:       article.section       ?? 'reference',
            manufacturers: article.manufacturers ?? [],
            title:         article.title         ?? '',
            title_es:      article.title_es      ?? '',
            body:          article.body          ?? '',
            body_es:       article.body_es       ?? '',
          }
        : { ...EMPTY_FORM, section: defaultSection ?? 'reference' });
      setAttachments(article?.attachments ?? []);
      setDraftRef(article ? null : newKbArticleRef());
      setError('');
      setUploadPct(null);
      addedPaths.current   = new Set();
      removedPaths.current = new Set();
    }
  }, [open, article, defaultSection]);

  const articleId = article?.id ?? draftRef?.id;

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleMfr(mfr) {
    setForm((f) => ({
      ...f,
      manufacturers: f.manufacturers.includes(mfr)
        ? f.manufacturers.filter((m) => m !== mfr)
        : [...f.manufacturers, mfr],
    }));
  }

  async function handleFiles(e) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // allow re-selecting the same file
    if (!files.length || !articleId) return;

    if (attachments.length + files.length > MAX_ATTACHMENTS) {
      setError(t('kb.form.tooManyFiles', { max: MAX_ATTACHMENTS }));
      return;
    }

    setError('');
    for (const file of files) {
      setUploadPct(0);
      try {
        const attachment = await uploadKbAttachment(articleId, file, setUploadPct);
        addedPaths.current.add(attachment.path);
        setAttachments((list) => [...list, attachment]);
      } catch (err) {
        setError(err.message || t('kb.form.uploadError'));
        break;
      }
    }
    setUploadPct(null);
  }

  function removeAttachment(attachment) {
    setAttachments((list) => list.filter((a) => a.path !== attachment.path));
    if (addedPaths.current.has(attachment.path)) {
      // Added this session — nothing references it, delete now.
      addedPaths.current.delete(attachment.path);
      deleteKbAttachment(attachment.path);
    } else {
      removedPaths.current.add(attachment.path);
    }
  }

  function handleCancel() {
    // Files uploaded this session but never saved are orphans — clean up.
    for (const path of addedPaths.current) deleteKbAttachment(path);
    addedPaths.current = new Set();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError(t('kb.form.titleRequired')); return; }
    if (!form.body.trim())  { setError(t('kb.form.bodyRequired'));  return; }

    setSaving(true);
    setError('');
    try {
      const data = {
        section:       form.section,
        manufacturers: form.manufacturers,
        title:         form.title.trim(),
        title_es:      form.title_es.trim() || null,
        body:          form.body.trim(),
        body_es:       form.body_es.trim() || null,
        attachments,
      };
      if (article) {
        await updateKbArticle(article.id, data, user.uid);
      } else {
        await createKbArticle(draftRef, data, user.uid);
      }
      // Doc no longer references the removed files — now they can go.
      for (const path of removedPaths.current) deleteKbAttachment(path);
      removedPaths.current = new Set();
      addedPaths.current   = new Set(); // saved, no longer orphans
      onClose();
    } catch (err) {
      setError(err.message || t('kb.form.saveError'));
    } finally {
      setSaving(false);
    }
  }

  const busy  = saving || uploadPct !== null;
  const title = article ? t('kb.form.editTitle') : t('kb.form.newTitle');

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={busy ? undefined : handleCancel}
      PaperProps={{ sx: { width: { xs: '100%', sm: 480 }, p: 3 } }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2.5}>
        <Typography variant="h6" fontWeight={700}>{title}</Typography>
        <IconButton onClick={handleCancel} size="small" disabled={busy}><CloseIcon /></IconButton>
      </Stack>

      <form onSubmit={handleSubmit} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}

          {/* Section */}
          <FormControl size="small" fullWidth>
            <FormLabel sx={{ fontSize: 13, mb: 0.5 }}>{t('kb.form.section')} *</FormLabel>
            <Select value={form.section} onChange={(e) => set('section', e.target.value)}>
              {KB_SECTIONS.map((s) => (
                <MenuItem key={s} value={s}>{t(`kb.sections.${s}`)}</MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Manufacturers — optional; none checked = applies to everything */}
          <FormControl component="fieldset">
            <FormLabel component="legend" sx={{ fontSize: 13, mb: 0.5 }}>
              {t('kb.form.manufacturers')}
            </FormLabel>
            <FormGroup row>
              {['PAUSE', 'MDC'].map((mfr) => (
                <FormControlLabel
                  key={mfr}
                  label={mfr}
                  control={
                    <Checkbox
                      checked={form.manufacturers.includes(mfr)}
                      onChange={() => toggleMfr(mfr)}
                      size="small"
                    />
                  }
                />
              ))}
            </FormGroup>
            <Typography variant="caption" color="text.secondary">
              {t('kb.form.manufacturersHint')}
            </Typography>
          </FormControl>

          {/* Title */}
          <TextField
            label={`${t('kb.form.titleEn')} *`}
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            fullWidth
            size="small"
            inputProps={{ maxLength: 200 }}
          />
          <TextField
            label={t('kb.form.titleEs')}
            value={form.title_es}
            onChange={(e) => set('title_es', e.target.value)}
            fullWidth
            size="small"
            inputProps={{ maxLength: 200 }}
          />

          {/* Body */}
          <TextField
            label={`${t('kb.form.bodyEn')} *`}
            value={form.body}
            onChange={(e) => set('body', e.target.value)}
            multiline
            minRows={8}
            maxRows={20}
            fullWidth
            size="small"
            helperText={t('kb.form.bodyHint')}
            inputProps={{ maxLength: 20000 }}
          />
          <TextField
            label={t('kb.form.bodyEs')}
            value={form.body_es}
            onChange={(e) => set('body_es', e.target.value)}
            multiline
            minRows={4}
            maxRows={20}
            fullWidth
            size="small"
            inputProps={{ maxLength: 20000 }}
          />

          {/* Attachments */}
          <Box>
            <FormLabel sx={{ fontSize: 13 }}>{t('kb.attachments')}</FormLabel>
            <Stack spacing={0.75} sx={{ mt: 1 }}>
              {attachments.map((a) => {
                const FileIcon = a.contentType?.startsWith('image/') ? ImageIcon : PictureAsPdfIcon;
                return (
                  <Stack
                    key={a.path}
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, px: 1.25, py: 0.75 }}
                  >
                    <FileIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Typography variant="body2" noWrap sx={{ flex: 1 }}>{a.name}</Typography>
                    <IconButton
                      size="small"
                      onClick={() => removeAttachment(a)}
                      disabled={busy}
                      aria-label={t('kb.form.removeFile')}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                );
              })}
            </Stack>

            {uploadPct !== null && (
              <LinearProgress variant="determinate" value={uploadPct} sx={{ mt: 1 }} />
            )}

            <Button
              startIcon={<UploadFileIcon />}
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || attachments.length >= MAX_ATTACHMENTS}
              size="small"
              sx={{ mt: 1 }}
            >
              {t('kb.form.addFiles')}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept="image/*,application/pdf"
              onChange={handleFiles}
            />
          </Box>

          {/* Actions */}
          <Stack direction="row" spacing={1.5} pt={1}>
            <Button variant="outlined" onClick={handleCancel} disabled={busy} fullWidth>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={busy}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
              fullWidth
            >
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Drawer>
  );
}
