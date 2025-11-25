import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  Divider,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { Add as AddIcon, Logout as LogoutIcon, MailOutline as MailIcon, Settings as SettingsIcon, Close as CloseIcon } from '@mui/icons-material';
import EmailList from './components/EmailList';
import EmailView from './components/EmailView';
import ThreadView from './components/ThreadView';
import EmailCompose from './components/EmailCompose';
import EmailEditor from './components/EmailEditor';
import AuthConnect from './components/AuthConnect';
import Sidebar from './components/Sidebar';
import FolderNavigation from './components/FolderNavigation';
import JobEmailsView from './components/JobEmailsView';
import { grantStorage } from './services/auth';
import { emailService, emailJobAssociationService } from './services/api';

function App() {
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [selectedThread, setSelectedThread] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [folder, setFolder] = useState('inbox');
  const [grantId, setGrantId] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [settings, setSettings] = useState({
    sendEmailsUsingConnectedAccount: false,
    autoAssociateEmailsWithJobs: false,
    autoAssociateEmailsWithContacts: false,
    syncCalendarAppointments: false,
  });

  useEffect(() => {
    // Check for existing grant ID
    const storedGrantId = grantStorage.getGrantId();
    if (storedGrantId) {
      setGrantId(storedGrantId);
      setIsAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    // Fetch user email when grantId is available
    if (grantId) {
      emailService.getUserEmail(grantId)
        .then(response => {
          const email = response.data?.email || '';
          setUserEmail(email);
        })
        .catch(error => {
          console.error('Error fetching user email:', error);
          setUserEmail('');
        });
    }
  }, [grantId]);

  const handleConnected = (newGrantId) => {
    setGrantId(newGrantId);
    setIsAuthenticated(true);
    setViewMode('list');
    setFolder('inbox');
  };

  const handleLogout = () => {
    grantStorage.clearGrantId();
    setGrantId(null);
    setIsAuthenticated(false);
    setSelectedEmail(null);
    setViewMode('list');
  };

  const handleEmailSelect = (data) => {
    // Handle both old format (email object) and new format ({ thread, email })
    if (data.thread && data.email) {
      setSelectedThread(data.thread);
      setSelectedEmail(data.email);
      setViewMode('thread');
    } else {
      // Old format - treat as single email
      setSelectedEmail(data);
      setSelectedThread(null);
      setViewMode('view');
    }
  };

  const handleCompose = () => {
    setSelectedEmail(null);
    setViewMode('compose');
  };

  const handleEdit = () => {
    setViewMode('edit');
  };

  const handleReply = async () => {
    if (!selectedEmail) return;
    try {
      // Fetch full email details for reply
      const emailResponse = await emailService.getEmail(grantId, selectedEmail.id);
      const email = emailResponse.data;
      const replyTo = email.from || '';
      const replySubject = email.subject ? (email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`) : 'Re:';
      
      // Fetch job association - try thread first, then email
      let associatedJob = '';
      try {
        if (email.threadId) {
          const threadJobResponse = await emailJobAssociationService.getJobForThread(email.threadId);
          if (threadJobResponse.data.jobId) {
            associatedJob = threadJobResponse.data.jobId;
          }
        }
        if (!associatedJob) {
          const jobResponse = await emailJobAssociationService.getJobForEmail(selectedEmail.id);
          if (jobResponse.data.jobId) {
            associatedJob = jobResponse.data.jobId;
          }
        }
      } catch (error) {
        // No association found, that's fine
        console.log('No job association found for email/thread');
      }
      
      setSelectedEmail({
        ...selectedEmail,
        replyData: {
          to: replyTo,
          cc: '',
          bcc: '',
          subject: replySubject,
          body: '',
          associatedJob: associatedJob,
        }
      });
      setViewMode('compose');
    } catch (error) {
      console.error('Error fetching email for reply:', error);
      alert('Failed to load email for reply');
    }
  };

  const handleReplyAll = async () => {
    if (!selectedEmail) return;
    try {
      // Fetch full email details for reply all
      const emailResponse = await emailService.getEmail(grantId, selectedEmail.id);
      const email = emailResponse.data;
      const replyTo = email.from || '';
      const replyCc = email.cc && email.cc.length > 0 ? email.cc.join(', ') : '';
      const replySubject = email.subject ? (email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`) : 'Re:';
      
      // Fetch job association - try thread first, then email
      let associatedJob = '';
      try {
        const emailResponse = await emailService.getEmail(grantId, selectedEmail.id);
        const email = emailResponse.data;
        if (email.threadId) {
          const threadJobResponse = await emailJobAssociationService.getJobForThread(email.threadId);
          if (threadJobResponse.data.jobId) {
            associatedJob = threadJobResponse.data.jobId;
          }
        }
        if (!associatedJob) {
          const jobResponse = await emailJobAssociationService.getJobForEmail(selectedEmail.id);
          if (jobResponse.data.jobId) {
            associatedJob = jobResponse.data.jobId;
          }
        }
      } catch (error) {
        // No association found, that's fine
        console.log('No job association found for email/thread');
      }
      
      setSelectedEmail({
        ...selectedEmail,
        replyData: {
          to: replyTo,
          cc: replyCc,
          bcc: '',
          subject: replySubject,
          body: '',
          associatedJob: associatedJob,
        }
      });
      setViewMode('compose');
    } catch (error) {
      console.error('Error fetching email for reply all:', error);
      alert('Failed to load email for reply all');
    }
  };

  const handleForward = () => {
    if (!selectedEmail) return;
    // Fetch full email details for forward
    emailService.getEmail(grantId, selectedEmail.id).then(response => {
      const email = response.data;
      const forwardSubject = email.subject ? (email.subject.startsWith('Fw:') ? email.subject : `Fw: ${email.subject}`) : 'Fw:';
      const forwardBody = `\n\n---------- Forwarded message ----------\nFrom: ${email.from || 'Unknown'}\nDate: ${email.date ? new Date(email.date).toLocaleString() : 'Unknown'}\nTo: ${email.to ? email.to.join(', ') : ''}\nSubject: ${email.subject || '(No Subject)'}\n\n${email.body || ''}`;
      
      setSelectedEmail({
        ...selectedEmail,
        replyData: {
          to: '',
          cc: '',
          bcc: '',
          subject: forwardSubject,
          body: forwardBody,
        }
      });
      setViewMode('compose');
    }).catch(error => {
      console.error('Error fetching email for forward:', error);
      alert('Failed to load email for forward');
    });
  };

  const handleDeleteEmail = async () => {
    if (!selectedEmail) return;
    if (!window.confirm('Are you sure you want to delete this email?')) {
      return;
    }
    
    try {
      await emailService.deleteEmail(grantId, selectedEmail.id);
      setViewMode('list');
      setSelectedEmail(null);
    } catch (error) {
      console.error('Error deleting email:', error);
      alert('Failed to delete email. Please try again.');
    }
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedEmail(null);
    setSelectedThread(null);
    setSelectedJobId(null);
  };

  const handleBackToJobEmails = () => {
    setViewMode('job_emails');
    setSelectedEmail(null);
    // Keep selectedJobId so we stay in job_emails view
  };

  const handleJobClick = (jobId) => {
    setSelectedJobId(jobId);
    setViewMode('job_emails');
  };

  const handleJobEmailReply = async (email) => {
    // Fetch full email details for reply
    try {
      const emailResponse = await emailService.getEmail(grantId, email.id);
      const emailData = emailResponse.data;
      const replyTo = emailData.from || '';
      const replySubject = emailData.subject ? (emailData.subject.startsWith('Re:') ? emailData.subject : `Re: ${emailData.subject}`) : 'Re:';
      
      // Fetch job association for the original email
      let associatedJob = '';
      try {
        const jobResponse = await emailJobAssociationService.getJobForEmail(email.id);
        if (jobResponse.data.jobId) {
          associatedJob = jobResponse.data.jobId;
        }
      } catch (error) {
        console.log('No job association found for email');
      }
      
      setSelectedEmail({
        id: email.id,
        replyData: {
          to: replyTo,
          cc: '',
          bcc: '',
          subject: replySubject,
          body: '',
          associatedJob: associatedJob,
        }
      });
      setViewMode('compose');
    } catch (error) {
      console.error('Error fetching email for reply:', error);
      alert('Failed to load email for reply');
    }
  };

  const handleJobEmailView = (email) => {
    // Keep selectedJobId so we know to go back to job_emails view
    setSelectedEmail(email);
    setViewMode('view');
  };

  const handleFolderChange = (newFolder) => {
    setFolder(newFolder);
    setViewMode('list');
    setSelectedEmail(null);
  };

  const handleUnreadCountChange = (folderName, count) => {
    setUnreadCounts(prev => ({
      ...prev,
      [folderName]: count,
    }));
  };

  const handleSettingsClick = () => {
    setSettingsOpen(true);
  };

  const handleSettingsClose = () => {
    setSettingsOpen(false);
  };

  const handleSettingChange = (settingName) => {
    setSettings(prev => ({
      ...prev,
      [settingName]: !prev[settingName],
    }));
    // TODO: Save settings to backend when implemented
  };

  if (!isAuthenticated) {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <AuthConnect onConnected={handleConnected} />
      </Container>
    );
  }


  const sidebarWidth = sidebarCollapsed ? 64 : 280;

  return (
    <Box sx={{ flexGrow: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Sidebar 
        collapsed={sidebarCollapsed}
        onCollapseChange={setSidebarCollapsed}
      />
      <AppBar 
        position="fixed" 
        sx={{ 
          zIndex: (theme) => theme.zIndex.drawer + 1,
          left: `${sidebarWidth}px`,
          width: `calc(100% - ${sidebarWidth}px)`,
          backgroundColor: 'white',
          color: 'text.primary',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          transition: 'left 0.3s, width 0.3s',
        }}
      >
        <Toolbar>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexGrow: 1 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                backgroundColor: 'white',
                border: '1px solid #e0e0e0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MailIcon sx={{ color: '#333', fontSize: 20 }} />
            </Box>
            <Box>
              <Typography 
                variant="h6" 
                component="div" 
                sx={{ 
                  color: 'text.primary',
                  fontSize: '16px',
                  fontWeight: 500,
                  lineHeight: 1.2,
                  mb: 0.5,
                }}
              >
                Email
              </Typography>
              <Typography 
                variant="body2" 
                component="div" 
                sx={{ 
                  color: 'text.secondary',
                  fontSize: '12px',
                  lineHeight: 1.2,
                }}
              >
                Centralized mailbox for job-related emails and documents.
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton
              onClick={handleSettingsClick}
              sx={{
                color: 'text.primary',
                '&:hover': {
                  backgroundColor: 'rgba(0, 0, 0, 0.04)',
                },
              }}
              aria-label="settings"
            >
              <SettingsIcon />
            </IconButton>
            <Button
              color="primary"
              variant="outlined"
              startIcon={<LogoutIcon />}
              onClick={handleLogout}
            >
              Disconnect
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Settings Dialog - Full Screen */}
      <Dialog
        open={settingsOpen}
        onClose={handleSettingsClose}
        fullScreen
        PaperProps={{
          sx: {
            backgroundColor: '#ffffff',
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            pb: 2,
            borderBottom: '1px solid #e0e0e0',
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: 600, fontSize: '24px' }}>
            Settings
          </Typography>
          <IconButton
            onClick={handleSettingsClose}
            sx={{
              color: 'text.primary',
              '&:hover': {
                backgroundColor: 'rgba(0, 0, 0, 0.04)',
              },
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 4 }}>
          <Box sx={{ maxWidth: 800, mx: 'auto' }}>
            {/* Connected Account Section */}
            {userEmail && (
              <Box sx={{ mb: 4, p: 2.5, backgroundColor: '#f5f5f5', borderRadius: 2, border: '1px solid #e0e0e0' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '12px', mb: 1, fontWeight: 500 }}>
                      Connected Account
                    </Typography>
                    <Typography variant="h6" sx={{ fontSize: '18px', fontWeight: 500 }}>
                      {userEmail}
                    </Typography>
                  </Box>
                  <Button
                    color="primary"
                    variant="outlined"
                    startIcon={<LogoutIcon />}
                    onClick={() => {
                      handleSettingsClose();
                      handleLogout();
                    }}
                    sx={{
                      ml: 2,
                      textTransform: 'none',
                    }}
                  >
                    Disconnect
                  </Button>
                </Box>
              </Box>
            )}

            {/* Settings Toggles */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ p: 3, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.sendEmailsUsingConnectedAccount}
                      onChange={() => handleSettingChange('sendEmailsUsingConnectedAccount')}
                      color="primary"
                      size="medium"
                    />
                  }
                  label={
                    <Box sx={{ ml: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 500, fontSize: '16px', mb: 0.5 }}>
                        Send Emails Using Connected Account
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '14px' }}>
                        Use your connected email (Gmail/O365) for all outgoing Xcelerate communications.
                      </Typography>
                    </Box>
                  }
                  sx={{ m: 0, alignItems: 'flex-start', width: '100%' }}
                />
              </Box>

              <Box sx={{ p: 3, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.autoAssociateEmailsWithJobs}
                      onChange={() => handleSettingChange('autoAssociateEmailsWithJobs')}
                      color="primary"
                      size="medium"
                    />
                  }
                  label={
                    <Box sx={{ ml: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 500, fontSize: '16px', mb: 0.5 }}>
                        Auto-Associate Emails with Jobs
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '14px' }}>
                        Automatically link incoming/outgoing emails to matching job records.
                      </Typography>
                    </Box>
                  }
                  sx={{ m: 0, alignItems: 'flex-start', width: '100%' }}
                />
              </Box>

              <Box sx={{ p: 3, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.autoAssociateEmailsWithContacts}
                      onChange={() => handleSettingChange('autoAssociateEmailsWithContacts')}
                      color="primary"
                      size="medium"
                    />
                  }
                  label={
                    <Box sx={{ ml: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 500, fontSize: '16px', mb: 0.5 }}>
                        Auto-Associate Emails with Contacts
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '14px' }}>
                        Automatically link emails to CRM contacts based on matching addresses.
                      </Typography>
                    </Box>
                  }
                  sx={{ m: 0, alignItems: 'flex-start', width: '100%' }}
                />
              </Box>

              <Box sx={{ p: 3, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.syncCalendarAppointments}
                      onChange={() => handleSettingChange('syncCalendarAppointments')}
                      color="primary"
                      size="medium"
                    />
                  }
                  label={
                    <Box sx={{ ml: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 500, fontSize: '16px', mb: 0.5 }}>
                        Sync Calendar Appointments
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '14px' }}>
                        Sync appointments between Xcelerate and your connected calendar.
                      </Typography>
                    </Box>
                  }
                  sx={{ m: 0, alignItems: 'flex-start', width: '100%' }}
                />
              </Box>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      <Box sx={{ display: 'flex', flex: 1 }}>
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            mt: '64px',
            ml: `${sidebarWidth}px`,
            width: `calc(100% - ${sidebarWidth}px)`,
            transition: 'margin-left 0.3s, width 0.3s',
            height: 'calc(100vh - 64px)',
            overflow: 'hidden',
          }}
        >
          {viewMode === 'list' && (
            <Box
              sx={{
                display: 'flex',
                height: 'calc(100vh - 64px)',
                overflow: 'hidden',
              }}
            >
              {/* Folder Navigation Section */}
              <FolderNavigation
                folder={folder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                unreadCounts={unreadCounts}
              />

              {/* Email List Section - Full Width */}
              <Box
                sx={{
                  flex: 1,
                  overflow: 'hidden',
                  backgroundColor: '#ffffff',
                }}
              >
                <EmailList
                  grantId={grantId}
                  folder={folder}
                  onEmailSelect={handleEmailSelect}
                  onUnreadCountChange={handleUnreadCountChange}
                  onJobClick={handleJobClick}
                />
              </Box>
            </Box>
          )}

          {viewMode === 'thread' && selectedThread && (
            <Box
              sx={{
                display: 'flex',
                height: 'calc(100vh - 64px)',
                overflow: 'hidden',
              }}
            >
              {/* Folder Navigation Section */}
              <FolderNavigation
                folder={folder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                unreadCounts={unreadCounts}
              />

              {/* Thread View Section */}
              <Box
                sx={{
                  flex: 1,
                  overflow: 'hidden',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                }}
              >
                <ThreadView
                  grantId={grantId}
                  thread={selectedThread}
                  onBack={handleBackToList}
                  onReply={handleReply}
                  onReplyAll={handleReplyAll}
                  onForward={handleForward}
                  onDelete={handleDeleteEmail}
                  onAssociate={async (threadId, jobId) => {
                    try {
                      await emailJobAssociationService.associateThreadToJob(threadId, jobId);
                    } catch (error) {
                      console.error('Error associating thread:', error);
                    }
                  }}
                />
              </Box>
            </Box>
          )}

          {viewMode === 'view' && selectedEmail && (
            <Box
              sx={{
                display: 'flex',
                height: 'calc(100vh - 64px)',
                overflow: 'hidden',
              }}
            >
              {/* Folder Navigation Section */}
              <FolderNavigation
                folder={folder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                unreadCounts={unreadCounts}
              />

              {/* Email View Section */}
              <Box
                sx={{
                  flex: 1,
                  overflow: 'hidden',
                  backgroundColor: '#ffffff',
                }}
              >
                <EmailView
                  grantId={grantId}
                  emailId={selectedEmail.id}
                  onReply={handleReply}
                  onReplyAll={handleReplyAll}
                  onForward={handleForward}
                  onDelete={handleDeleteEmail}
                  onBack={selectedJobId ? handleBackToJobEmails : handleBackToList}
                />
              </Box>
            </Box>
          )}

          {viewMode === 'compose' && (
            <Box
              sx={{
                display: 'flex',
                height: 'calc(100vh - 64px)',
                overflow: 'hidden',
              }}
            >
              {/* Folder Navigation Section */}
              <FolderNavigation
                folder={folder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                unreadCounts={unreadCounts}
              />

              {/* Compose Section */}
              <Box sx={{ flex: 1, overflow: 'hidden' }}>
                <EmailCompose
                  grantId={grantId}
                  onSend={handleBackToList}
                  onCancel={handleBackToList}
                  initialData={selectedEmail?.replyData}
                />
              </Box>
            </Box>
          )}

          {viewMode === 'edit' && selectedEmail && (
            <Box sx={{ p: 3, height: '100%', overflowY: 'auto' }}>
              <EmailEditor
                grantId={grantId}
                emailId={selectedEmail.id}
                onSave={handleBackToList}
                onCancel={() => setViewMode('list')}
              />
            </Box>
          )}

          {viewMode === 'job_emails' && selectedJobId && (
            <Box
              sx={{
                display: 'flex',
                height: 'calc(100vh - 64px)',
                overflow: 'hidden',
              }}
            >
              {/* Folder Navigation Section */}
              <FolderNavigation
                folder={folder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                unreadCounts={unreadCounts}
              />

              {/* Job Emails View Section */}
              <Box sx={{ flex: 1, overflow: 'hidden' }}>
                <JobEmailsView
                  grantId={grantId}
                  jobId={selectedJobId}
                  onBack={handleBackToList}
                  onReply={handleJobEmailReply}
                  onViewEmail={handleJobEmailView}
                />
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

export default App;

