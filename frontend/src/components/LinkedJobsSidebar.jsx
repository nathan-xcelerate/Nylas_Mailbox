import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  OutlinedInput,
  Alert,
} from '@mui/material';
import { emailJobAssociationService } from '../services/api';

const jobOptions = [
  '25-0001-W Jamie Smith',
  '25-0002-W John Arnold',
  '25-0003-W Amy Adams',
  '25-0001-C Jamie Smith',
];

const LinkedJobsSidebar = ({ emailId, threadId, selectedJob: externalSelectedJob, onJobChange, autoAssociate = false, onAssociationChange, grantId }) => {
  const [selectedJob, setSelectedJob] = useState(externalSelectedJob || '');
  const [currentAssociation, setCurrentAssociation] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (externalSelectedJob !== undefined) {
      setSelectedJob(externalSelectedJob);
    }
  }, [externalSelectedJob]);

  useEffect(() => {
    if (threadId || emailId) {
      loadExistingAssociation();
    } else {
      setCurrentAssociation('');
      // If no threadId/emailId and no external selected job, reset to empty
      if (externalSelectedJob === undefined) {
        setSelectedJob('');
      }
    }
  }, [threadId, emailId]);

  const loadExistingAssociation = async () => {
    try {
      let emailJobId = null;
      let threadJobId = null;
      
      // Check email-level association if emailId is provided
      if (emailId) {
        try {
          const emailResponse = await emailJobAssociationService.getJobForEmail(emailId);
          emailJobId = emailResponse.data.jobId || null;
        } catch (error) {
          console.log('No email-level association found');
        }
      }
      
      // Check thread-level association if threadId is provided
      if (threadId) {
        try {
          const threadResponse = await emailJobAssociationService.getJobForThread(threadId);
          threadJobId = threadResponse.data.jobId || null;
        } catch (error) {
          console.log('No thread-level association found');
        }
      }
      
      // Prioritize email-level association, fallback to thread-level
      const finalJobId = emailJobId || threadJobId;
      
      if (finalJobId) {
        // Only set if not controlled externally
        if (externalSelectedJob === undefined) {
          setSelectedJob(finalJobId);
        }
        setCurrentAssociation(finalJobId);
      } else {
        // Only set if not controlled externally
        if (externalSelectedJob === undefined) {
          setSelectedJob('');
        }
        setCurrentAssociation('');
      }
    } catch (error) {
      // No existing association, that's fine
      console.log('Error loading associations:', error);
      // Only set if not controlled externally
      if (externalSelectedJob === undefined) {
        setSelectedJob('');
      }
      setCurrentAssociation('');
    }
  };

  const handleChange = (event) => {
    const newJob = event.target.value;
    setSelectedJob(newJob);
    if (onJobChange) {
      onJobChange(newJob);
    }
    
    // If auto-associate is enabled and we have a threadId/emailId, associate immediately
    // Note: In compose mode, emailId may not exist yet, so association happens on save/send
    if (autoAssociate && (threadId || emailId) && newJob) {
      handleAssociate(newJob).then(async result => {
        if (result.success) {
          // Show warning if present, otherwise show success
          if (result.warning) {
            setMessage({ type: 'warning', text: result.warning });
          } else {
            setMessage({ type: 'success', text: 'Job associated successfully' });
          }
          setTimeout(() => setMessage(null), result.warning ? 8000 : 3000);
          // Reload existing association to update state
          await loadExistingAssociation();
          // Trigger refresh callback if provided
          if (onAssociationChange) {
            setTimeout(() => {
              onAssociationChange();
            }, 300);
          }
        } else {
          setMessage({ type: 'error', text: result.error || 'Failed to associate job' });
        }
      });
    }
  };

  const hasChanged = selectedJob !== currentAssociation;
  
  // Expose method to associate from parent component
  const handleAssociate = async (jobToAssociate = null) => {
    const jobId = jobToAssociate || selectedJob;
    
    if (!threadId && !emailId) {
      return { success: false, error: 'Thread ID or Email ID is required' };
    }

    if (!jobId) {
      return { success: false, error: 'Please select a job' };
    }

    try {
      setLoading(true);
      if (threadId) {
        // Use thread association
        await emailJobAssociationService.associateThreadToJob(threadId, jobId);
        setCurrentAssociation(jobId);
        return { success: true };
      } else {
        // Fallback to email association - pass grantId if available for validation
        const response = await emailJobAssociationService.associateEmailToJob(emailId, jobId, grantId);
        
        // Check for warning in response
        const warning = response.data.warning;
        setCurrentAssociation(jobId);
        return { success: true, warning: warning };
      }
    } catch (error) {
      console.error('Error associating job:', error);
      return { success: false, error: error.response?.data?.message || error.message };
    } finally {
      setLoading(false);
    }
  };

  const handleAssociateClick = async () => {
    const result = await handleAssociate();
    if (result.success) {
      // Show warning if present, otherwise show success
      if (result.warning) {
        setMessage({ type: 'warning', text: result.warning });
        setTimeout(() => setMessage(null), 8000);
      } else {
        setMessage({ type: 'success', text: 'Job associated successfully' });
        setTimeout(() => setMessage(null), 3000);
      }
      // Reload existing association to update state
      await loadExistingAssociation();
      // Trigger refresh callback if provided (e.g., to refresh thread view badges)
      if (onAssociationChange) {
        // Small delay to ensure backend has processed the change
        setTimeout(() => {
          onAssociationChange();
        }, 300);
      }
    } else {
      setMessage({ type: 'error', text: result.error || 'Failed to associate job. Please try again.' });
    }
  };

  return (
    <Box
      sx={{
        width: '230px',
        flexShrink: 0,
        borderLeft: '1px solid #e0e0e0',
        backgroundColor: '#ffffff',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: 2,
      }}
    >
      <Typography variant="h6" sx={{ mb: 1, fontSize: '16px', fontWeight: 600 }}>
        Link to a Job
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontSize: '12px' }}>
        Find existing jobs and associate it with the {threadId ? 'thread' : 'email'}.
      </Typography>

      {message && (
        <Alert 
          severity={message.type === 'warning' ? 'warning' : message.type} 
          sx={{ mb: 2 }}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel id="linked-job-label" size="small">Select Job</InputLabel>
        <Select
          labelId="linked-job-label"
          id="linked-job-select"
          value={selectedJob}
          onChange={handleChange}
          input={<OutlinedInput label="Select Job" size="small" />}
          size="small"
          disabled={loading}
          sx={{
            '& .MuiSelect-select': {
              fontSize: '14px',
              py: 1,
              whiteSpace: 'normal',
              wordWrap: 'break-word',
            },
          }}
        >
          {jobOptions.map((job) => (
            <MenuItem key={job} value={job} sx={{ fontSize: '14px', whiteSpace: 'normal', wordWrap: 'break-word' }}>
              {job}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {!autoAssociate && (
        <Button
          variant="contained"
          color="primary"
          onClick={handleAssociateClick}
          disabled={(!threadId && !emailId) || !selectedJob || loading || !hasChanged}
          fullWidth
          sx={{
            textTransform: 'none',
            fontWeight: 500,
          }}
        >
          {loading ? 'Associating...' : 'Associate'}
        </Button>
      )}
    </Box>
  );
};

export default LinkedJobsSidebar;

