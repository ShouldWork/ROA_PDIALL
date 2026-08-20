import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardContent, Typography, Alert, Divider } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import BrandMark from '../components/BrandMark';

export default function Login() {
  const { t } = useTranslation();
  const { user, userProfile, loading, authError, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && userProfile?.active) {
      navigate('/', { replace: true });
    }
  }, [user, userProfile, loading, navigate]);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 400, width: '100%' }}>
        <CardContent sx={{ p: 4 }}>
          {/* Header — official ROA badge with the product name beneath */}
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 4 }}>
            <BrandMark size={56} centered label="PDI" caption={t('login.caption')} />
          </Box>

          <Divider sx={{ mb: 3 }} />

          <Typography variant="body2" color="text.secondary" textAlign="center" mb={3}>
            {t('login.prompt')}
          </Typography>

          {authError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {authError}
            </Alert>
          )}

          <Button
            variant="contained"
            size="large"
            fullWidth
            startIcon={<GoogleIcon />}
            onClick={signInWithGoogle}
          >
            {t('login.signIn')}
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
