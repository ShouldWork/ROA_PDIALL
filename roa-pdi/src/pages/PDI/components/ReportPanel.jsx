import { useState } from 'react';
import {
  Stack, Fab, Tooltip, Snackbar, Alert, CircularProgress,
} from '@mui/material';
import DescriptionIcon    from '@mui/icons-material/Description';
import PersonOutlineIcon  from '@mui/icons-material/PersonOutline';
import BuildIcon          from '@mui/icons-material/Build';
import AutorenewIcon      from '@mui/icons-material/Autorenew';
import { useTranslation } from 'react-i18next';
import { generatePDIReports } from '../../../services/reports';

/**
 * Report access for completed PDIs, compacted into floating square buttons
 * (the theme squares Fabs) bottom-right: customer PDF, internal PDF, and a
 * small regenerate for those allowed. Before generation there is a single
 * generate button. Tooltips carry the labels; errors surface as a snackbar.
 * Sits where the suggest FAB lives on in-progress PDIs — the two never
 * render together (suggest is in_progress-only, reports completed-only).
 */
export default function ReportPanel({ pdi, items, uid, canGenerate }) {
  const { t } = useTranslation();
  const [generating, setGenerating] = useState(false);
  const [error, setError]           = useState('');

  const hasReports = Boolean(pdi.reportUrl && pdi.internalReportUrl);

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      await generatePDIReports(pdi, items, uid);
    } catch (err) {
      setError(err.message || t('reports.error'));
    } finally {
      setGenerating(false);
    }
  }

  const paperFab = {
    bgcolor: 'background.paper',
    border: '1px solid',
    borderColor: 'divider',
    color: 'text.primary',
    '&:hover': { bgcolor: 'action.hover' },
  };

  return (
    <>
      <Stack
        spacing={1}
        alignItems="flex-end"
        sx={{ position: 'fixed', bottom: { xs: 80, md: 24 }, right: 16, zIndex: 1200 }}
      >
        {hasReports ? (
          <>
            <Tooltip title={t('reports.customer')} placement="left">
              <Fab
                size="medium"
                color="primary"
                component="a"
                href={pdi.reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('reports.customer')}
              >
                <PersonOutlineIcon />
              </Fab>
            </Tooltip>
            <Tooltip title={t('reports.internal')} placement="left">
              <Fab
                size="medium"
                component="a"
                href={pdi.internalReportUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('reports.internal')}
                sx={paperFab}
              >
                <BuildIcon />
              </Fab>
            </Tooltip>
            {canGenerate && (
              <Tooltip title={generating ? t('reports.regenerating') : t('reports.regenerate')} placement="left">
                <span>
                  <Fab
                    size="small"
                    onClick={handleGenerate}
                    disabled={generating}
                    aria-label={t('reports.regenerate')}
                    sx={paperFab}
                  >
                    {generating
                      ? <CircularProgress size={16} color="inherit" />
                      : <AutorenewIcon fontSize="small" />}
                  </Fab>
                </span>
              </Tooltip>
            )}
          </>
        ) : canGenerate ? (
          <Tooltip title={generating ? t('reports.generating') : t('reports.generate')} placement="left">
            <span>
              <Fab
                color="primary"
                onClick={handleGenerate}
                disabled={generating}
                aria-label={t('reports.generate')}
              >
                {generating
                  ? <CircularProgress size={22} color="inherit" />
                  : <DescriptionIcon />}
              </Fab>
            </span>
          </Tooltip>
        ) : null}
      </Stack>

      <Snackbar
        open={Boolean(error)}
        autoHideDuration={6000}
        onClose={() => setError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" onClose={() => setError('')}>{error}</Alert>
      </Snackbar>
    </>
  );
}
