import { useState, useEffect, useMemo } from 'react';
import {
  Drawer, Box, Typography, TextField, Button, Stack,
  IconButton, Fab, Alert, CircularProgress, MenuItem,
} from '@mui/material';
import AddCommentIcon from '@mui/icons-material/AddComment';
import CloseIcon      from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { submitSuggestion } from '../../../services/suggestions';
import { fetchTemplateItems } from '../../../services/template';
import { localizedCategory, localizedSubcategory } from '../../../utils/localized';
import { useAuth } from '../../../contexts/AuthContext';

/**
 * Technician suggestion flow. Category and subcategory are picked from the
 * live template (dropdowns, not free text), so suggestions land in real
 * places and the admin queue never fills with near-duplicate category
 * spellings. The dropdowns show the technician's language; the stored value
 * stays the canonical English key. Only the item text is free-form.
 */
export default function SuggestItemDrawer({ manufacturer }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [open,       setOpen]       = useState(false);
  const [category,   setCategory]   = useState('');
  const [subcategory,setSubcategory]= useState('');
  const [itemText,   setItemText]   = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success,    setSuccess]    = useState(false);
  const [error,      setError]      = useState('');
  const [templateItems, setTemplateItems] = useState(null);

  // Load the manufacturer's template once, on first open, to source the
  // dropdown options.
  useEffect(() => {
    if (!open || templateItems) return undefined;
    let cancelled = false;
    fetchTemplateItems(manufacturer)
      .then((list) => { if (!cancelled) setTemplateItems(list); })
      .catch(() => { if (!cancelled) setTemplateItems([]); });
    return () => { cancelled = true; };
  }, [open, templateItems, manufacturer]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const item of templateItems ?? []) {
      if (item.category && !map.has(item.category)) map.set(item.category, item);
    }
    return [...map.entries()]
      .map(([name, sample]) => ({ name, sample }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [templateItems]);

  const subcategories = useMemo(() => {
    if (!category) return [];
    const map = new Map();
    for (const item of templateItems ?? []) {
      if (item.category === category && item.subcategory && !map.has(item.subcategory)) {
        map.set(item.subcategory, item);
      }
    }
    return [...map.entries()]
      .map(([name, sample]) => ({ name, sample }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [templateItems, category]);

  // M4: useEffect with cleanup replaces the bare setTimeout in handleClose,
  // ensuring the timer is cancelled if the component unmounts before it fires.
  useEffect(() => {
    if (open) return undefined;
    const id = setTimeout(() => {
      setCategory('');
      setSubcategory('');
      setItemText('');
      setSuccess(false);
      setError('');
    }, 300); // matches MUI drawer close transition
    return () => clearTimeout(id);
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!itemText.trim() || !category) return;
    setSubmitting(true);
    setError('');
    try {
      await submitSuggestion({
        manufacturer,
        category,
        subcategory,
        itemText: itemText.trim(),
        suggestedBy: user.uid,
      });
      setSuccess(true);
    } catch {
      setError(t('suggest.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Floating action button */}
      <Fab
        size="medium"
        color="secondary"
        onClick={() => setOpen(true)}
        sx={{
          position: 'fixed',
          bottom: { xs: 80, md: 24 },   // above bottom nav on mobile
          right: 16,
          zIndex: 1200,
        }}
      >
        <AddCommentIcon />
      </Fab>

      {/* Bottom drawer */}
      <Drawer
        anchor="bottom"
        open={open}
        onClose={() => setOpen(false)}
        PaperProps={{ sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '85vh' } }}
      >
        <Box sx={{ p: 3, maxWidth: 560, mx: 'auto', width: '100%' }}>
          {/* Handle + header */}
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: 'divider' }} />
          </Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
            <Typography variant="h6" fontWeight={700}>{t('suggest.title')}</Typography>
            <IconButton onClick={() => setOpen(false)} size="small"><CloseIcon /></IconButton>
          </Stack>

          <Typography variant="body2" color="text.secondary" mb={2}>
            {t('suggest.intro', { mfr: manufacturer })}
          </Typography>

          {success ? (
            <Box sx={{ textAlign: 'center', py: 3 }}>
              <Alert severity="success" sx={{ mb: 2 }}>
                {t('suggest.success')}
              </Alert>
              <Button variant="outlined" onClick={() => setOpen(false)}>{t('suggest.close')}</Button>
            </Box>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <Stack spacing={2}>
                {error && <Alert severity="error">{error}</Alert>}

                <TextField
                  select
                  required
                  label={t('suggest.category')}
                  value={category}
                  onChange={(e) => { setCategory(e.target.value); setSubcategory(''); }}
                  size="small"
                  fullWidth
                  disabled={templateItems === null}
                >
                  {categories.map((c) => (
                    <MenuItem key={c.name} value={c.name}>
                      {localizedCategory(c.name, c.sample)}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label={t('suggest.subcategory')}
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  size="small"
                  fullWidth
                  disabled={!category}
                >
                  <MenuItem value="">{t('suggest.none')}</MenuItem>
                  {subcategories.map((s) => (
                    <MenuItem key={s.name} value={s.name}>
                      {localizedSubcategory(s.sample)}
                    </MenuItem>
                  ))}
                </TextField>

                {/* M4: maxLength prevents arbitrarily large submissions */}
                <TextField
                  label={t('suggest.item')}
                  placeholder={t('suggest.itemPlaceholder')}
                  value={itemText}
                  onChange={(e) => setItemText(e.target.value)}
                  multiline
                  rows={3}
                  fullWidth
                  required
                  inputProps={{ maxLength: 500 }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="secondary"
                  size="large"
                  disabled={submitting || !itemText.trim() || !category}
                >
                  {submitting
                    ? <Stack direction="row" spacing={1} alignItems="center">
                        <CircularProgress size={16} color="inherit" />
                        <span>{t('suggest.submitting')}</span>
                      </Stack>
                    : t('suggest.submit')}
                </Button>
              </Stack>
            </form>
          )}
        </Box>
      </Drawer>
    </>
  );
}
