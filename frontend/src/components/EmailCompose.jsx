import React, { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Button,
  Paper,
  Typography,
  Menu,
  MenuItem,
  Divider,
} from '@mui/material';
import { 
  ArrowBack as ArrowBackIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { emailService, emailJobAssociationService } from '../services/api';
import LinkedJobsSidebar from './LinkedJobsSidebar';

const EmailCompose = ({ grantId, onSend, onCancel, initialData }) => {
  const [formData, setFormData] = useState({
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    body: '',
  });
  
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [templateAnchor, setTemplateAnchor] = useState(null);
  const [insertFieldAnchor, setInsertFieldAnchor] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [selectedJob, setSelectedJob] = useState('');

  useEffect(() => {
    if (initialData) {
      setFormData({
        to: initialData.to || '',
        cc: initialData.cc || '',
        bcc: initialData.bcc || '',
        subject: initialData.subject || '',
        body: initialData.body || '',
      });
      // Set the associated job if provided
      if (initialData.associatedJob) {
        setSelectedJob(initialData.associatedJob);
      }
    }
  }, [initialData]);

  const handleChange = (field) => (e) => {
    setFormData({ ...formData, [field]: e.target.value });
  };

  const handleSaveDraft = async () => {
    try {
      setSending(true);
      setStatusMessage('Saving draft...');
      
      const email = {
        to: formData.to.split(',').map(email => email.trim()).filter(email => email),
        cc: formData.cc ? formData.cc.split(',').map(email => email.trim()).filter(email => email) : [],
        bcc: formData.bcc ? formData.bcc.split(',').map(email => email.trim()).filter(email => email) : [],
        subject: formData.subject,
        body: formData.body,
      };
      
      const response = await emailService.saveDraft(grantId, email);
      const savedDraftId = response.data.id;
      setDraftId(savedDraftId);
      
      // Automatically associate job if one is selected
      if (selectedJob && savedDraftId) {
        try {
          const response = await emailJobAssociationService.associateEmailToJob(savedDraftId, selectedJob, grantId);
          if (response.data.warning) {
            console.warn('Association warning:', response.data.warning);
          }
        } catch (error) {
          console.error('Error associating job:', error);
          // Don't fail the draft save if association fails
        }
      }
      
      setStatusMessage('Draft saved successfully');
      
      setTimeout(() => {
        setStatusMessage('');
        setSending(false);
      }, 2000);
    } catch (error) {
      console.error('Error saving draft:', error);
      alert('Failed to save draft. Please try again.');
      setSending(false);
      setStatusMessage('');
    }
  };

  const handleDiscard = () => {
    if (window.confirm('Are you sure you want to discard this email?')) {
      setFormData({ to: '', cc: '', bcc: '', subject: '', body: '' });
      if (onCancel) onCancel();
    }
  };

  const handleSend = async () => {
    if (!formData.to.trim()) {
      alert('Please enter at least one recipient');
      return;
    }

    try {
      setSending(true);
      setStatusMessage('Saving draft...');
      
      const email = {
        to: formData.to.split(',').map(email => email.trim()).filter(email => email),
        cc: formData.cc ? formData.cc.split(',').map(email => email.trim()).filter(email => email) : [],
        bcc: formData.bcc ? formData.bcc.split(',').map(email => email.trim()).filter(email => email) : [],
        subject: formData.subject,
        body: formData.body,
      };
      
      // Step 1: Save the draft (create new or use existing)
      let finalDraftId = draftId;
      if (!finalDraftId) {
        const draftResponse = await emailService.saveDraft(grantId, email);
        finalDraftId = draftResponse.data.id;
        setDraftId(finalDraftId);
      } else {
        // If draft already exists, save it again to update it
        const draftResponse = await emailService.saveDraft(grantId, email);
        finalDraftId = draftResponse.data.id;
      }
      
      // Step 2: Send the draft
      setStatusMessage('Sending email...');
      const sendResponse = await emailService.sendDraft(grantId, finalDraftId);
      
      // Step 3: Associate job with the SENT email
      // When a draft is sent, Nylas returns a message object with a new ID
      // We need to associate the job with this sent message ID, not the draft ID
      if (selectedJob) {
        let emailIdToAssociate = null;
        
        // Check response structure - could be sendResponse.data.id or sendResponse.data
        if (sendResponse && sendResponse.data) {
          const responseData = sendResponse.data;
          
          // Check if it's a sent message (not a draft)
          // Sent messages have object type "message" or no object type
          const objectType = responseData.object;
          
          if (responseData.id) {
            // If it's not a draft, use the sent message ID
            if (objectType !== 'draft') {
              emailIdToAssociate = responseData.id;
              console.log('Using sent message ID for association:', emailIdToAssociate);
            } else {
              // If it's still a draft, use draft ID (might be async sending)
              emailIdToAssociate = finalDraftId;
              console.log('Response is still draft, using draft ID:', emailIdToAssociate);
            }
          } else {
            // Fallback to draft ID
            emailIdToAssociate = finalDraftId;
            console.log('No ID in response, using draft ID:', emailIdToAssociate);
          }
        } else {
          // Fallback to draft ID
          emailIdToAssociate = finalDraftId;
          console.log('No response data, using draft ID:', emailIdToAssociate);
        }
        
        if (emailIdToAssociate) {
          try {
            const response = await emailJobAssociationService.associateEmailToJob(emailIdToAssociate, selectedJob, grantId);
            if (response.data.warning) {
              console.warn('Association warning:', response.data.warning);
            }
            console.log('Job successfully associated:', emailIdToAssociate, selectedJob);
          } catch (error) {
            console.error('Error associating job:', error);
            // Don't fail the send if association fails
          }
        }
      }
      
      // Success - reset form and navigate back
      setFormData({ to: '', cc: '', bcc: '', subject: '', body: '' });
      setSelectedJob('');
      setDraftId(null);
      if (onSend) onSend();
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email. Please try again.');
    } finally {
      setSending(false);
      setStatusMessage('');
    }
  };

  const handleTemplateSelect = (template) => {
    // Placeholder for template selection
    console.log('Selected template:', template);
    setTemplateAnchor(null);
  };

  const handleInsertField = (field) => {
    // Placeholder for field insertion
    const fieldPlaceholder = `{${field}}`;
    setFormData({ ...formData, body: formData.body + fieldPlaceholder });
    setInsertFieldAnchor(null);
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Paper sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <Box display="flex" alignItems="center" gap={2} mb={2}>
            {onCancel && (
              <Button
                startIcon={<ArrowBackIcon />}
                onClick={onCancel}
                variant="outlined"
                size="small"
              >
                Back
              </Button>
            )}
            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              Compose Email
            </Typography>
            <Box display="flex" gap={1}>
              <Button
                startIcon={<EditIcon />}
                onClick={handleSaveDraft}
                disabled={sending}
                sx={{
                  backgroundColor: 'white',
                  color: 'text.primary',
                  border: '1px solid #e0e0e0',
                  textTransform: 'none',
                  fontWeight: 500,
                  '&:hover': {
                    backgroundColor: '#f5f5f5',
                  },
                }}
              >
                Save as Draft
              </Button>
              <Button
                startIcon={<DeleteIcon />}
                onClick={handleDiscard}
                disabled={sending}
                sx={{
                  backgroundColor: 'white',
                  color: 'text.primary',
                  border: '1px solid #e0e0e0',
                  textTransform: 'none',
                  fontWeight: 500,
                  '&:hover': {
                    backgroundColor: '#f5f5f5',
                  },
                }}
              >
                Discard
              </Button>
            </Box>
          </Box>
          
          <Box display="flex" flexDirection="column" gap={2}>
            <Box>
              <Typography variant="body2" fontWeight="bold" sx={{ mb: 0.5 }}>
                To
              </Typography>
              <TextField
                value={formData.to}
                onChange={handleChange('to')}
                required
                fullWidth
                size="small"
                placeholder="james@gmail.com"
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    opacity: 0.4,
                  },
                }}
              />
            </Box>
            
            <Box>
              <Typography variant="body2" fontWeight="bold" sx={{ mb: 0.5 }}>
                CC
              </Typography>
              <TextField
                value={formData.cc}
                onChange={handleChange('cc')}
                fullWidth
                size="small"
                placeholder="email@example.com (optional)"
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    opacity: 0.4,
                  },
                }}
              />
            </Box>
            
            <Box>
              <Typography variant="body2" fontWeight="bold" sx={{ mb: 0.5 }}>
                BCC
              </Typography>
              <TextField
                value={formData.bcc}
                onChange={handleChange('bcc')}
                fullWidth
                size="small"
                placeholder="email@example.com (optional)"
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    opacity: 0.4,
                  },
                }}
              />
            </Box>
            
            <Box>
              <Typography variant="body2" fontWeight="bold" sx={{ mb: 0.5 }}>
                Subject
              </Typography>
              <TextField
                value={formData.subject}
                onChange={handleChange('subject')}
                fullWidth
                size="small"
                placeholder="Type your subject here"
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    opacity: 0.4,
                  },
                }}
              />
            </Box>
            
            <Box>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Typography variant="body2" fontWeight="bold">
                  Body
                </Typography>
                <Box display="flex" gap={1}>
                  <Button
                    onClick={(e) => setTemplateAnchor(e.currentTarget)}
                    sx={{
                      color: 'text.primary',
                      textTransform: 'none',
                      fontWeight: 500,
                      minWidth: 'auto',
                      px: 1.5,
                    }}
                  >
                    Choose Template
                  </Button>
                  <Menu
                    anchorEl={templateAnchor}
                    open={Boolean(templateAnchor)}
                    onClose={() => setTemplateAnchor(null)}
                  >
                    <MenuItem onClick={() => handleTemplateSelect('Estimate')}>Estimate</MenuItem>
                    <MenuItem onClick={() => handleTemplateSelect('Invoice')}>Invoice</MenuItem>
                    <MenuItem onClick={() => handleTemplateSelect('Intro')}>Intro</MenuItem>
                    <Divider />
                    <MenuItem onClick={() => setTemplateAnchor(null)}>Save Draft as template</MenuItem>
                    <MenuItem onClick={() => setTemplateAnchor(null)}>Manage templates</MenuItem>
                  </Menu>
                  
                  <Button
                    onClick={(e) => setInsertFieldAnchor(e.currentTarget)}
                    sx={{
                      color: 'text.primary',
                      textTransform: 'none',
                      fontWeight: 500,
                      minWidth: 'auto',
                      px: 1.5,
                    }}
                  >
                    Insert Field
                  </Button>
                  <Menu
                    anchorEl={insertFieldAnchor}
                    open={Boolean(insertFieldAnchor)}
                    onClose={() => setInsertFieldAnchor(null)}
                  >
                    <MenuItem onClick={() => handleInsertField('Customer Name')}>Customer Name</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Job Number')}>Job Number</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Claim Number')}>Claim Number</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Phone Number')}>Phone Number</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Address')}>Address</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Total Estimate Amount')}>Total Estimate Amount</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Total Invoice Amount')}>Total Invoice Amount</MenuItem>
                    <MenuItem onClick={() => handleInsertField('Balance Owing')}>Balance Owing</MenuItem>
                  </Menu>
                  
                  <Button
                    sx={{
                      color: 'text.primary',
                      textTransform: 'none',
                      fontWeight: 500,
                      minWidth: 'auto',
                      px: 1.5,
                    }}
                  >
                    Forms
                  </Button>
                </Box>
              </Box>
              <TextField
                value={formData.body}
                onChange={handleChange('body')}
                multiline
                rows={10}
                fullWidth
                placeholder="Write your email content here"
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    opacity: 0.4,
                  },
                }}
              />
            </Box>
            
            {statusMessage && (
              <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                {statusMessage}
              </Typography>
            )}
            
            <Box display="flex" gap={2} justifyContent="flex-end">
              <Button 
                variant="contained" 
                onClick={handleSend} 
                disabled={sending}
              >
                {sending ? 'Sending...' : 'Send'}
              </Button>
            </Box>
          </Box>
        </Paper>
      </Box>
      <LinkedJobsSidebar 
        emailId={draftId} 
        selectedJob={selectedJob}
        grantId={grantId}
        onJobChange={setSelectedJob}
        autoAssociate={true}
      />
    </Box>
  );
};

export default EmailCompose;

