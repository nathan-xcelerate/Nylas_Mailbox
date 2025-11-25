import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  OutlinedInput,
  Typography,
  Box,
} from '@mui/material';
import { emailJobAssociationService } from '../services/api';

const jobOptions = [
  '25-0001-W Jamie Smith',
  '25-0002-W John Arnold',
  '25-0003-W Amy Adams',
  '25-0001-C Jamie Smith',
];

const AssociationPopup = ({ open, onClose, emailId, currentJob, onAssociate, grantId }) => {
  const [selectedJob, setSelectedJob] = useState(currentJob || '');
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState(null);

  useEffect(() => {
    if (open) {
      setSelectedJob(currentJob || '');
      setWarning(null);
    }
  }, [open, currentJob]);

  const handleAssociate = async () => {
    if (!emailId || !selectedJob) {
      return;
    }

    try {
      setLoading(true);
      setWarning(null);
      const response = await emailJobAssociationService.associateEmailToJob(emailId, selectedJob, grantId);
      
      // Check for warning in response
      if (response.data.warning) {
        setWarning(response.data.warning);
        // Still proceed with association, but show warning
        if (onAssociate) {
          onAssociate(selectedJob);
        }
        // Don't close immediately if there's a warning - let user see it
        setTimeout(() => {
          onClose();
        }, 3000);
      } else {
        if (onAssociate) {
          onAssociate(selectedJob);
        }
        onClose();
      }
    } catch (error) {
      console.error('Error associating job:', error);
      alert('Failed to associate job. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    if (!emailId) {
      return;
    }

    try {
      setLoading(true);
      await emailJobAssociationService.removeAssociation(emailId);
      if (onAssociate) {
        onAssociate('');
      }
      onClose();
    } catch (error) {
      console.error('Error removing association:', error);
      alert('Failed to remove association. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Typography variant="h6" sx={{ fontSize: '16px', fontWeight: 600 }}>
          Link to a Job
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontSize: '12px' }}>
          Find existing jobs and associate it with the email.
        </Typography>
        
        {warning && (
          <Box sx={{ mb: 2, p: 1.5, backgroundColor: '#fff3cd', borderRadius: 1, border: '1px solid #ffc107' }}>
            <Typography variant="body2" sx={{ color: '#856404', fontSize: '12px' }}>
              ⚠️ {warning}
            </Typography>
          </Box>
        )}
        
        <FormControl fullWidth sx={{ mb: 2 }}>
          <InputLabel id="job-select-label" size="small">Select Job</InputLabel>
          <Select
            labelId="job-select-label"
            id="job-select"
            value={selectedJob}
            onChange={(e) => setSelectedJob(e.target.value)}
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
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        {currentJob && (
          <Button onClick={handleRemove} color="error" disabled={loading}>
            Remove Association
          </Button>
        )}
        <Button 
          onClick={handleAssociate} 
          variant="contained" 
          disabled={!selectedJob || loading || selectedJob === currentJob}
        >
          {loading ? 'Associating...' : 'Associate'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AssociationPopup;

