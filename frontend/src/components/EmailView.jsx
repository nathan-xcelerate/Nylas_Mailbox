import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Divider,
  Button,
  CircularProgress,
} from '@mui/material';
import { 
  ArrowBack as ArrowBackIcon,
  Reply as ReplyIcon,
  ReplyAll as ReplyAllIcon,
  Forward as ForwardIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { emailService } from '../services/api';
import LinkedJobsSidebar from './LinkedJobsSidebar';

const EmailView = ({ grantId, emailId, onReply, onReplyAll, onForward, onDelete, onBack }) => {
  const [email, setEmail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (emailId && grantId) {
      fetchEmail();
    }
  }, [grantId, emailId]);

  const fetchEmail = async () => {
    try {
      setLoading(true);
      const response = await emailService.getEmail(grantId, emailId);
      setEmail(response.data);
    } catch (error) {
      console.error('Error fetching email:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress />
      </Box>
    );
  }

  if (!email) {
    return (
      <Paper sx={{ p: 3 }}>
        <Typography>No email selected</Typography>
      </Paper>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Paper sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column', borderRadius: 0, boxShadow: 'none' }}>
            <Box mb={2}>
              <Box display="flex" alignItems="center" gap={2} mb={2}>
                {onBack && (
                  <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={onBack}
                    variant="outlined"
                    size="small"
                  >
                    Back
                  </Button>
                )}
                <Typography variant="h5" sx={{ flexGrow: 1 }}>
                  {email.subject || '(No Subject)'}
                </Typography>
                <Box display="flex" gap={1}>
                  {onReply && (
                    <Button
                      variant="outlined"
                      startIcon={<ReplyIcon />}
                      onClick={onReply}
                      size="small"
                    >
                      Reply
                    </Button>
                  )}
                  {onReplyAll && (
                    <Button
                      variant="outlined"
                      startIcon={<ReplyAllIcon />}
                      onClick={onReplyAll}
                      size="small"
                    >
                      Reply All
                    </Button>
                  )}
                  {onForward && (
                    <Button
                      variant="outlined"
                      startIcon={<ForwardIcon />}
                      onClick={onForward}
                      size="small"
                    >
                      Forward
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      variant="outlined"
                      startIcon={<DeleteIcon />}
                      onClick={onDelete}
                      size="small"
                      color="error"
                    >
                      Delete
                    </Button>
                  )}
                </Box>
              </Box>
              <Box display="flex" gap={1} mb={2}>
                {email.unread && <Chip label="Unread" size="small" color="primary" />}
              </Box>
            </Box>
            
            <Divider sx={{ my: 2 }} />
            
            <Box mb={2}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                <strong>From:</strong> {email.from || 'Unknown'}
              </Typography>
              {email.to && email.to.length > 0 && (
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>To:</strong> {email.to.join(', ')}
                </Typography>
              )}
              {email.cc && email.cc.length > 0 && (
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>CC:</strong> {email.cc.join(', ')}
                </Typography>
              )}
              {email.bcc && email.bcc.length > 0 && (
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>BCC:</strong> {email.bcc.join(', ')}
                </Typography>
              )}
              <Typography variant="body2" color="text.secondary">
                <strong>Date:</strong> {email.date ? new Date(email.date).toLocaleString() : 'Unknown'}
              </Typography>
            </Box>
            
            <Divider sx={{ my: 2 }} />
            
            <Box sx={{ flex: 1, overflowY: 'auto' }}>
              <Typography
                variant="body1"
                component="div"
                dangerouslySetInnerHTML={{ __html: email.body || 'No content' }}
                sx={{ whiteSpace: 'pre-wrap' }}
              />
            </Box>
          </Paper>
        </Box>
        <LinkedJobsSidebar emailId={emailId} threadId={email?.threadId} grantId={grantId} />
      </Box>
    </Box>
  );
};

export default EmailView;

