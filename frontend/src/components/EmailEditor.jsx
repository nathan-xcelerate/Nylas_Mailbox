import React, { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Button,
  Paper,
  Typography,
  CircularProgress,
} from '@mui/material';
import { emailService } from '../services/api';

const EmailEditor = ({ grantId, emailId, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    subject: '',
    body: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (emailId && grantId) {
      fetchEmail();
    }
  }, [grantId, emailId]);

  const fetchEmail = async () => {
    try {
      setLoading(true);
      const response = await emailService.getEmail(grantId, emailId);
      const email = response.data;
      setFormData({
        subject: email.subject || '',
        body: email.body || '',
      });
    } catch (error) {
      console.error('Error fetching email:', error);
      alert('Failed to load email');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field) => (e) => {
    setFormData({ ...formData, [field]: e.target.value });
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await emailService.updateEmail(grantId, emailId, formData);
      if (onSave) onSave();
    } catch (error) {
      console.error('Error updating email:', error);
      alert('Failed to update email. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Edit Email
      </Typography>
      
      <Box display="flex" flexDirection="column" gap={2}>
        <TextField
          label="Subject"
          value={formData.subject}
          onChange={handleChange('subject')}
          fullWidth
        />
        <TextField
          label="Body"
          value={formData.body}
          onChange={handleChange('body')}
          multiline
          rows={10}
          fullWidth
        />
        
        <Box display="flex" gap={2} justifyContent="flex-end">
          {onCancel && (
            <Button variant="outlined" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </Box>
      </Box>
    </Paper>
  );
};

export default EmailEditor;

