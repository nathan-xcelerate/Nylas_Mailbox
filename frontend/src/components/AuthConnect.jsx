import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Paper,
  Typography,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Google as GoogleIcon, Microsoft as MicrosoftIcon } from '@mui/icons-material';
import { authService, grantStorage } from '../services/auth';

const AuthConnect = ({ onConnected }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Check for callback in current URL (if redirected back to app)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    
    if (code) {
      handleCallback(code);
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleConnect = async (provider) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await authService.getAuthUrl(provider);
      const authUrl = response.data.authUrl;
      
      // Redirect to OAuth URL (better for mobile and some browsers)
      window.location.href = authUrl;
    } catch (err) {
      setError('Failed to initiate OAuth flow');
      setLoading(false);
      console.error(err);
    }
  };

  const handleCallback = async (code) => {
    try {
      setLoading(true);
      setError(null);
      const response = await authService.handleCallback(code);
      const grantId = response.data.grantId;
      
      if (grantId) {
        grantStorage.setGrantId(grantId);
        if (onConnected) onConnected(grantId);
      } else {
        setError('Failed to get grant ID from response');
      }
      
      setLoading(false);
    } catch (err) {
      let errorMessage = 'Failed to complete authentication. Please try again.';
      
      if (err.response?.data?.errorCode === '31004') {
        errorMessage = 'Gmail integration not found. Please ensure Gmail integration is enabled in your Nylas account.';
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.data?.error) {
        errorMessage = err.response.data.error;
      }
      
      setError(errorMessage);
      setLoading(false);
      console.error('Authentication error:', err);
    }
  };

  return (
    <Paper sx={{ p: 4, textAlign: 'center', maxWidth: 500, mx: 'auto', mt: 8 }}>
      <Typography variant="h5" gutterBottom>
        Connect Your Email Account
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
        Connect your Gmail or Office 365 account to get started
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      
      <Box display="flex" flexDirection="column" gap={2} maxWidth={300} mx="auto">
        <Button
          variant="outlined"
          size="large"
          startIcon={<GoogleIcon />}
          onClick={() => handleConnect('gmail')}
          disabled={loading}
          fullWidth
        >
          Connect Gmail
        </Button>
        
        <Button
          variant="outlined"
          size="large"
          startIcon={<MicrosoftIcon />}
          onClick={() => handleConnect('microsoft')}
          disabled={loading}
          fullWidth
        >
          Connect Office 365
        </Button>
        
        {loading && (
          <Box display="flex" justifyContent="center" mt={2}>
            <CircularProgress size={24} />
            <Typography variant="body2" sx={{ ml: 2 }}>
              Connecting...
            </Typography>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default AuthConnect;

