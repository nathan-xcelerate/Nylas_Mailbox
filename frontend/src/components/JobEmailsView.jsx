import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Button,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Reply as ReplyIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { emailService, emailJobAssociationService } from '../services/api';
import AssociationPopup from './AssociationPopup';

const JobEmailsView = ({ grantId, jobId, onBack, onReply, onViewEmail }) => {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [associationPopupOpen, setAssociationPopupOpen] = useState(false);
  const [selectedEmailForAssociation, setSelectedEmailForAssociation] = useState(null);
  const [emailAssociations, setEmailAssociations] = useState({});

  useEffect(() => {
    if (grantId && jobId) {
      fetchEmailsForJob();
    }
  }, [grantId, jobId]);

  const fetchEmailsForJob = async () => {
    try {
      setLoading(true);
      // Get email IDs for this job
      const associationResponse = await emailJobAssociationService.getEmailsForJob(jobId);
      const emailIds = associationResponse.data.emailIds || [];

      // Fetch full email details for each email ID
      const emailPromises = emailIds.map(emailId =>
        emailService.getEmail(grantId, emailId).catch(error => {
          console.error(`Error fetching email ${emailId}:`, error);
          return null;
        })
      );

      const emailResponses = await Promise.all(emailPromises);
      const fetchedEmails = emailResponses
        .filter(response => response !== null)
        .map(response => response.data);

      // Sort by date: oldest at bottom, newest at top
      fetchedEmails.sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA; // Newest first (at top)
      });

      setEmails(fetchedEmails);

      // Load associations for all emails
      const associationsMap = {};
      fetchedEmails.forEach(email => {
        associationsMap[email.id] = jobId;
      });
      setEmailAssociations(associationsMap);
    } catch (error) {
      console.error('Error fetching emails for job:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReply = (email) => {
    if (onReply) {
      onReply(email);
    }
  };

  const handleViewEmail = (email) => {
    if (onViewEmail) {
      onViewEmail(email);
    }
  };

  const handleOpenAssociationPopup = (email, e) => {
    e.stopPropagation();
    setSelectedEmailForAssociation(email);
    setAssociationPopupOpen(true);
  };

  const handleAssociationChange = (newJobId) => {
    if (selectedEmailForAssociation) {
      // Update local state
      const updatedAssociations = { ...emailAssociations };
      if (newJobId) {
        updatedAssociations[selectedEmailForAssociation.id] = newJobId;
      } else {
        delete updatedAssociations[selectedEmailForAssociation.id];
      }
      setEmailAssociations(updatedAssociations);

      // Remove email from list if association removed
      if (!newJobId) {
        setEmails(emails.filter(e => e.id !== selectedEmailForAssociation.id));
      }
    }
    setAssociationPopupOpen(false);
    setSelectedEmailForAssociation(null);
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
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
              Emails for {jobId}
            </Typography>
          </Box>
        </Box>

        <Divider sx={{ my: 2 }} />

        {emails.length === 0 ? (
          <Box p={3} textAlign="center">
            <Typography variant="body2" color="text.secondary">
              No emails associated with this job.
            </Typography>
          </Box>
        ) : (
          <List sx={{ flex: 1, overflowY: 'auto' }}>
            {emails.map((email, index) => (
              <React.Fragment key={email.id}>
                <ListItem
                  onClick={() => handleViewEmail(email)}
                  sx={{
                    py: 2,
                    px: 3,
                    cursor: 'pointer',
                    '&:hover': {
                      backgroundColor: '#f5f5f5',
                    },
                  }}
                >
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                        <Typography variant="subtitle1" fontWeight={email.unread ? 600 : 400}>
                          {email.subject || '(No Subject)'}
                        </Typography>
                        {email.unread && <Chip label="Unread" size="small" color="primary" />}
                      </Box>
                    }
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          <strong>From:</strong> {email.from || 'Unknown'}
                        </Typography>
                        {email.to && email.to.length > 0 && (
                          <Typography variant="body2" color="text.secondary">
                            <strong>To:</strong> {email.to.join(', ')}
                          </Typography>
                        )}
                        <Typography variant="body2" color="text.secondary">
                          <strong>Date:</strong> {email.date ? new Date(email.date).toLocaleString() : 'Unknown'}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Box display="flex" gap={1}>
                      <IconButton
                        edge="end"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReply(email);
                        }}
                        size="small"
                        title="Reply"
                      >
                        <ReplyIcon />
                      </IconButton>
                      <IconButton
                        edge="end"
                        onClick={(e) => handleOpenAssociationPopup(email, e)}
                        size="small"
                        title="Change Association"
                      >
                        <LinkIcon />
                      </IconButton>
                    </Box>
                  </ListItemSecondaryAction>
                </ListItem>
                {index < emails.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        )}
      </Paper>

      <AssociationPopup
        open={associationPopupOpen}
        onClose={() => {
          setAssociationPopupOpen(false);
          setSelectedEmailForAssociation(null);
        }}
        emailId={selectedEmailForAssociation?.id}
        currentJob={selectedEmailForAssociation ? emailAssociations[selectedEmailForAssociation.id] : ''}
        grantId={grantId}
        onAssociate={handleAssociationChange}
      />
    </Box>
  );
};

export default JobEmailsView;

