import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Button,
  Chip,
  Collapse,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Reply as ReplyIcon,
  ReplyAll as ReplyAllIcon,
  Forward as ForwardIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Work as WorkIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import EmailView from './EmailView';
import LinkedJobsSidebar from './LinkedJobsSidebar';
import { emailJobAssociationService } from '../services/api';

const ThreadView = ({ grantId, thread, onBack, onReply, onReplyAll, onForward, onDelete, onAssociate }) => {
  const [expandedMessages, setExpandedMessages] = useState(new Set());
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [selectedJob, setSelectedJob] = useState('');
  const [emailJobAssociations, setEmailJobAssociations] = useState({}); // emailId -> { jobId, isOverride }
  const [threadJobId, setThreadJobId] = useState(null);

  // Load thread and email associations
  useEffect(() => {
    if (thread && thread.id) {
      loadAssociations();
    }
  }, [thread?.id]);

  const loadAssociations = async () => {
    if (!thread || !thread.id) return;
    
    try {
      // Clear existing associations first
      setEmailJobAssociations({});
      
      // Load thread association
      let threadJob = null;
      try {
        const threadResponse = await emailJobAssociationService.getJobForThread(thread.id);
        threadJob = threadResponse.data.jobId || null;
        setThreadJobId(threadJob);
        if (threadJob && !selectedJob) {
          setSelectedJob(threadJob);
        }
      } catch (error) {
        console.log('No thread association found');
        setThreadJobId(null);
      }
      
      // Load email associations for each message
      // First, check for email-level associations only (without thread fallback)
      const associations = {};
      if (thread.messages && thread.messages.length > 0) {
        // Process all emails - if thread has association, ALL emails get it by default
        // unless they have their own email-level association
        for (const email of thread.messages) {
          try {
            // Check for email-level association ONLY (no thread fallback)
            const emailResponse = await emailJobAssociationService.getJobForEmail(email.id);
            const emailJob = emailResponse.data.jobId;
            
            if (emailJob) {
              // Email has its own association - check if it's an override
              const isOverride = threadJob && emailJob !== threadJob;
              associations[email.id] = {
                jobId: emailJob,
                isOverride: isOverride,
              };
            } else {
              // No email-level association, use thread-level (applies to ALL emails)
              if (threadJob) {
                associations[email.id] = {
                  jobId: threadJob,
                  isOverride: false,
                };
              }
            }
          } catch (error) {
            // API call failed or no email association found, use thread if available
            // This ensures ALL emails get the thread association
            if (threadJob) {
              associations[email.id] = {
                jobId: threadJob,
                isOverride: false,
              };
            }
          }
        }
      }
      
      setEmailJobAssociations(associations);
    } catch (error) {
      console.error('Error loading associations:', error);
    }
  };

  if (!thread || !thread.messages || thread.messages.length === 0) {
    return (
      <Paper sx={{ p: 3 }}>
        <Typography>No thread selected</Typography>
      </Paper>
    );
  }

  const handleToggleMessage = (emailId) => {
    const newExpanded = new Set(expandedMessages);
    if (newExpanded.has(emailId)) {
      newExpanded.delete(emailId);
    } else {
      newExpanded.add(emailId);
    }
    setExpandedMessages(newExpanded);
  };

  const handleEmailClick = (email) => {
    setSelectedEmail(email);
  };

  const handleBack = () => {
    setSelectedEmail(null);
    if (onBack) onBack();
  };

  // If an email is selected, show the full email view
  if (selectedEmail) {
    return (
      <EmailView
        grantId={grantId}
        emailId={selectedEmail.id}
        onReply={onReply ? () => onReply(selectedEmail) : undefined}
        onReplyAll={onReplyAll ? () => onReplyAll(selectedEmail) : undefined}
        onForward={onForward ? () => onForward(selectedEmail) : undefined}
        onDelete={onDelete ? () => onDelete(selectedEmail.id) : undefined}
        onBack={handleBack}
      />
    );
  }

  // Sort messages: oldest first
  const sortedMessages = [...thread.messages].sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    return dateA - dateB;
  });

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'row' }}>
      <Box sx={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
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
              {thread.subject || '(No Subject)'}
            </Typography>
            {thread.hasUnread && (
              <Chip label="Unread" size="small" color="primary" />
            )}
            <Chip label={`${thread.messageCount} message${thread.messageCount !== 1 ? 's' : ''}`} size="small" variant="outlined" />
          </Box>
        </Box>

        <Divider sx={{ my: 2 }} />

        <Box sx={{ flex: 1, overflowY: 'auto' }}>
          {sortedMessages.map((email, index) => {
            const isExpanded = expandedMessages.has(email.id);
            const isLast = index === sortedMessages.length - 1;

            return (
              <Box key={email.id} sx={{ mb: 2 }}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    cursor: 'pointer',
                    '&:hover': {
                      backgroundColor: '#f5f5f5',
                    },
                  }}
                  onClick={() => handleEmailClick(email)}
                >
                  <Box display="flex" alignItems="flex-start" gap={2}>
                    <Box sx={{ flex: 1 }}>
                      <Box display="flex" alignItems="center" gap={1} mb={1} flexWrap="wrap">
                        <Typography variant="subtitle2" fontWeight={600}>
                          {email.from || 'Unknown'}
                        </Typography>
                        {email.unread && (
                          <Chip label="New" size="small" color="primary" sx={{ height: '18px', fontSize: '10px' }} />
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {email.date ? new Date(email.date).toLocaleString() : 'No date'}
                        </Typography>
                        
                        {/* Job Association Badge for this email */}
                        {emailJobAssociations[email.id] && (
                          <Tooltip
                            title={
                              emailJobAssociations[email.id].isOverride
                                ? `This email has a different job association than the thread (Thread: ${threadJobId || 'None'})`
                                : 'Job association'
                            }
                          >
                            <Chip
                              icon={emailJobAssociations[email.id].isOverride ? <WarningIcon /> : <WorkIcon />}
                              label={emailJobAssociations[email.id].jobId}
                              size="small"
                              color={emailJobAssociations[email.id].isOverride ? 'warning' : 'primary'}
                              sx={{ 
                                fontWeight: 500,
                                height: '20px',
                                fontSize: '11px',
                              }}
                            />
                          </Tooltip>
                        )}
                      </Box>
                      {email.to && email.to.length > 0 && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                          To: {email.to.join(', ')}
                        </Typography>
                      )}
                      {email.cc && email.cc.length > 0 && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                          CC: {email.cc.join(', ')}
                        </Typography>
                      )}
                      <Collapse in={isExpanded}>
                        <Box sx={{ mt: 1, pt: 1, borderTop: '1px solid #e0e0e0' }}>
                          <Typography
                            variant="body2"
                            sx={{
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              '& img': { maxWidth: '100%' },
                            }}
                            dangerouslySetInnerHTML={{ __html: email.body || '(No content)' }}
                          />
                        </Box>
                      </Collapse>
                      {!isExpanded && email.body && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            mt: 1,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {email.body.replace(/<[^>]*>/g, '').substring(0, 150)}...
                        </Typography>
                      )}
                    </Box>
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleMessage(email.id);
                      }}
                    >
                      {isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                    </IconButton>
                  </Box>
                </Paper>
                {!isLast && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', my: 1 }}>
                    <Divider sx={{ width: '50%' }} />
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      </Paper>
      </Box>
      <LinkedJobsSidebar
        threadId={thread.id}
        selectedJob={selectedJob}
        grantId={grantId}
        onJobChange={(newJob) => {
          setSelectedJob(newJob);
        }}
        onAssociationChange={loadAssociations}
        autoAssociate={false}
      />
    </Box>
  );
};

export default ThreadView;

