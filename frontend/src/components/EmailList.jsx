import React, { useState, useEffect } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Checkbox,
  Avatar,
  Typography,
  Box,
  CircularProgress,
  Chip,
  TextField,
  InputAdornment,
  Button,
  Toolbar,
  Link,
  Select,
  MenuItem,
  OutlinedInput,
} from '@mui/material';
import {
  Search as SearchIcon,
  FilterList as FilterIcon,
  MarkEmailRead as MarkReadIcon,
  Refresh as RefreshIcon,
  Forum as ForumIcon,
} from '@mui/icons-material';
import { emailService, emailJobAssociationService } from '../services/api';

const jobOptions = [
  '25-0001-W Jamie Smith',
  '25-0002-W John Arnold',
  '25-0003-W Amy Adams',
  '25-0001-C Jamie Smith',
];

const EmailList = ({ grantId, folder = 'inbox', onEmailSelect, onDelete, onUnreadCountChange, onJobClick }) => {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedThreads, setSelectedThreads] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [jobAssociations, setJobAssociations] = useState({});
  const [userEmails, setUserEmails] = useState([]); // Array of all user emails (primary + aliases)
  const [editingThreadId, setEditingThreadId] = useState(null);
  const [savingThreadId, setSavingThreadId] = useState(null);

  useEffect(() => {
    if (grantId) {
      fetchThreads();
      // Fetch ALL user email addresses (primary + aliases) once and cache them
      emailService.getUserEmails(grantId)
        .then(response => {
          const emails = response.data?.emails || [];
          if (Array.isArray(emails) && emails.length > 0) {
            const normalizedEmails = emails
              .map(e => String(e).trim().toLowerCase())
              .filter(e => e && e.length > 0);
            setUserEmails(normalizedEmails);
            console.log('User emails cached:', normalizedEmails);
          } else {
            console.warn('User emails not found in backend response');
            setUserEmails([]);
          }
        })
        .catch(error => {
          console.error('Error fetching user emails:', error);
          setUserEmails([]);
        });
    }
  }, [grantId, folder]);

  useEffect(() => {
    if (onUnreadCountChange) {
      const unreadCount = threads.filter(thread => thread.hasUnread).length;
      onUnreadCountChange(folder, unreadCount);
    }
  }, [threads, folder, onUnreadCountChange]);

  useEffect(() => {
    // Load job associations for all threads
    const loadAssociations = async () => {
      try {
        // Fetch all associations at once
        const response = await emailJobAssociationService.getAllAssociations();
        const allAssociations = response.data.associations || [];
        
        // Create maps for both thread and email associations
        const threadAssociationsMap = {};
        const emailAssociationsMap = {};
        
        allAssociations.forEach(assoc => {
          if (assoc.threadId) {
            threadAssociationsMap[assoc.threadId] = assoc.jobId;
          }
          if (assoc.emailId) {
            emailAssociationsMap[assoc.emailId] = assoc.jobId;
          }
        });
        
        // Build final associations map: prioritize thread-level, fallback to email-level
        const associationsMap = {};
        threads.forEach(thread => {
          // Check thread-level first
          if (threadAssociationsMap[thread.id]) {
            associationsMap[thread.id] = threadAssociationsMap[thread.id];
          } else if (thread.messages && thread.messages.length > 0) {
            // Check email-level associations for messages in the thread
            // Use the first message's association if available
            const firstMessage = thread.messages[0];
            if (emailAssociationsMap[firstMessage.id]) {
              associationsMap[thread.id] = emailAssociationsMap[firstMessage.id];
            }
          }
        });
        
        setJobAssociations(associationsMap);
      } catch (error) {
        console.error('Error loading associations:', error);
        setJobAssociations({});
      }
    };

    if (threads.length > 0) {
      loadAssociations();
    } else {
      setJobAssociations({});
    }
  }, [threads]);

  const fetchThreads = async () => {
    try {
      setLoading(true);
      console.log('Fetching threads for grantId:', grantId, 'folder:', folder);
      const response = await emailService.getThreads(grantId, folder);
      console.log('Threads response:', response);
      console.log('Threads response.data:', response.data);
      console.log('Threads response.data type:', typeof response.data);
      console.log('Threads response.data is array:', Array.isArray(response.data));
      
      // Handle both direct array response and wrapped response
      let threadsData = [];
      if (Array.isArray(response.data)) {
        threadsData = response.data;
      } else if (response.data && Array.isArray(response.data.data)) {
        threadsData = response.data.data;
      } else if (response.data && Array.isArray(response.data.threads)) {
        threadsData = response.data.threads;
      }
      
      console.log('Setting threads:', threadsData.length, 'threads');
      console.log('First thread sample:', threadsData.length > 0 ? threadsData[0] : 'none');
      setThreads(threadsData);
    } catch (error) {
      console.error('Error fetching threads:', error);
      console.error('Error details:', error.response?.data || error.message);
      // Fallback to emails if threads endpoint fails
      try {
        console.log('Falling back to emails endpoint...');
        const emailResponse = await emailService.getEmails(grantId, folder);
        console.log('Emails response:', emailResponse);
        const emails = emailResponse.data || [];
        console.log('Got', emails.length, 'emails, grouping into threads...');
        // Group emails by threadId
        const emailMap = {};
        emails.forEach(email => {
          const threadId = email.threadId || email.id;
          if (!emailMap[threadId]) {
            emailMap[threadId] = {
              id: threadId,
              subject: email.subject,
              messages: [],
              hasUnread: false,
              messageCount: 0,
            };
          }
          emailMap[threadId].messages.push(email);
          if (email.unread) emailMap[threadId].hasUnread = true;
        });
        const groupedThreads = Object.values(emailMap).map(thread => ({
          ...thread,
          messageCount: thread.messages.length,
        }));
        console.log('Grouped into', groupedThreads.length, 'threads');
        setThreads(groupedThreads);
      } catch (fallbackError) {
        console.error('Error in fallback:', fallbackError);
        console.error('Fallback error details:', fallbackError.response?.data || fallbackError.message);
        setThreads([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (emailId, e) => {
    e.stopPropagation();
    try {
      await emailService.deleteEmail(grantId, emailId);
      // Refresh threads after deletion
      fetchThreads();
      if (onDelete) onDelete(emailId);
    } catch (error) {
      console.error('Error deleting email:', error);
      alert('Failed to delete email');
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress />
      </Box>
    );
  }

  const getInitials = (name) => {
    if (!name) return '?';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name[0].toUpperCase();
  };

  const getNameFromEmail = (email) => {
    if (!email) return 'Unknown';
    const parts = email.split('@')[0].split(/[._-]/);
    return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  };

  const truncateText = (text, maxLength = 30) => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  // Helper function to check if an email belongs to the user (checks all user emails)
  const isUserEmail = (email) => {
    if (!email || !userEmails || userEmails.length === 0) {
      // If we don't have user emails loaded yet, return false (assume it's not the user)
      // This prevents false positives, but we should still try to find external participants
      return false;
    }
    const emailLower = String(email).trim().toLowerCase();
    const isUser = userEmails.some(userEmail => userEmail === emailLower);
    return isUser;
  };

  // Extract external participants from a thread (excluding the logged-in user)
  // SIMPLIFIED APPROACH: Use the latest message and show the appropriate field based on folder
  const getExternalParticipants = (thread) => {
    if (!thread || !thread.messages || thread.messages.length === 0) {
      return { name: 'Unknown', email: 'Unknown', allParticipants: [] };
    }

    const latestMessage = thread.messages[thread.messages.length - 1];
    if (!latestMessage) {
      return { name: 'Unknown', email: 'Unknown', allParticipants: [] };
    }

    // DEBUG: Log for troubleshooting
    console.log('getExternalParticipants DEBUG:', {
      threadId: thread.id,
      folder: folder,
      userEmails: userEmails,
      latestMessageFrom: latestMessage.from,
      latestMessageTo: latestMessage.to
    });

    let participantEmail = null;
    let participantName = 'Unknown';

    // Collect ALL unique email addresses from the thread (from, to, cc, bcc)
    const allEmailsInThread = new Set();
    thread.messages.forEach(msg => {
      // Add "from" emails
      if (msg.from) {
        const email = String(msg.from).trim().toLowerCase();
        if (email) allEmailsInThread.add(email);
      }
      // Add "to" emails
      if (msg.to && Array.isArray(msg.to)) {
        msg.to.forEach(email => {
          const emailStr = String(email).trim().toLowerCase();
          if (emailStr) allEmailsInThread.add(emailStr);
        });
      }
      // Add "cc" emails
      if (msg.cc && Array.isArray(msg.cc)) {
        msg.cc.forEach(email => {
          const emailStr = String(email).trim().toLowerCase();
          if (emailStr) allEmailsInThread.add(emailStr);
        });
      }
      // Add "bcc" emails
      if (msg.bcc && Array.isArray(msg.bcc)) {
        msg.bcc.forEach(email => {
          const emailStr = String(email).trim().toLowerCase();
          if (emailStr) allEmailsInThread.add(emailStr);
        });
      }
    });

    // Filter out user emails to get only external participants
    const externalEmails = Array.from(allEmailsInThread).filter(email => {
      const isUser = isUserEmail(email);
      if (isUser) {
        console.log('getExternalParticipants: Filtered out user email:', email);
      }
      return !isUser;
    });

    console.log('getExternalParticipants DEBUG:', {
      allEmailsInThread: Array.from(allEmailsInThread),
      externalEmails: externalEmails,
      userEmails: userEmails
    });

    if (externalEmails.length === 0) {
      // If no external emails found (shouldn't happen, but handle gracefully)
      console.warn('getExternalParticipants: No external participants found for thread', thread.id, 'All emails:', Array.from(allEmailsInThread));
      // Fallback: return the first email that's not obviously a system email
      const fallbackEmail = Array.from(allEmailsInThread).find(email => 
        !email.includes('noreply') && !email.includes('no-reply') && !email.includes('donotreply')
      ) || Array.from(allEmailsInThread)[0];
      if (fallbackEmail) {
        return {
          name: getNameFromEmail(fallbackEmail),
          email: fallbackEmail,
          allParticipants: [{ name: getNameFromEmail(fallbackEmail), email: fallbackEmail }]
        };
      }
      return { name: 'Unknown', email: 'Unknown', allParticipants: [] };
    }

    // For inbox: prioritize the sender (from) of the latest message if it's external
    // For sent: prioritize a recipient (to) of the latest message if it's external
    if (folder === 'sent') {
      // In sent folder: find the first external recipient from the latest message
      if (latestMessage.to && Array.isArray(latestMessage.to)) {
        const recipients = latestMessage.to.map(e => String(e).trim().toLowerCase()).filter(e => e);
        const externalRecipient = recipients.find(email => externalEmails.includes(email));
        if (externalRecipient) {
          participantEmail = externalRecipient;
        }
      }
    } else {
      // In inbox: find the sender (from) of the latest message if it's external
      if (latestMessage.from) {
        const fromEmail = String(latestMessage.from).trim().toLowerCase();
        if (externalEmails.includes(fromEmail)) {
          participantEmail = fromEmail;
        }
      }
    }

    // If we still don't have a participant, use the first external email found
    if (!participantEmail) {
      participantEmail = externalEmails[0];
    }

    participantName = getNameFromEmail(participantEmail);

    // Create list of all external participants for tooltip
    const allParticipants = externalEmails.map(email => ({
      name: getNameFromEmail(email),
      email: email
    }));

    return {
      name: participantName,
      email: participantEmail,
      allParticipants: allParticipants
    };
  };

  const handleSelectAll = (event) => {
    if (event.target.checked) {
      setSelectedThreads(new Set(threads.map(thread => thread.id)));
    } else {
      setSelectedThreads(new Set());
    }
  };

  const handleSelectThread = (threadId) => {
    const newSelected = new Set(selectedThreads);
    if (newSelected.has(threadId)) {
      newSelected.delete(threadId);
    } else {
      newSelected.add(threadId);
    }
    setSelectedThreads(newSelected);
  };

  const handleDeleteSelected = async () => {
    // Delete all emails in selected threads
    const threadsToDelete = threads.filter(t => selectedThreads.has(t.id));
    for (const thread of threadsToDelete) {
      if (thread.messages) {
        for (const email of thread.messages) {
          try {
            await emailService.deleteEmail(grantId, email.id);
            if (onDelete) onDelete(email.id);
          } catch (error) {
            console.error('Error deleting email:', error);
          }
        }
      }
    }
    setSelectedThreads(new Set());
    fetchThreads(); // Refresh the list
  };

  const handleMarkAllAsRead = () => {
    // Placeholder for mark all as read functionality
    console.log('Marking all as read');
  };

  const handleRefresh = () => {
    fetchThreads();
  };

  const handleFilter = () => {
    // Placeholder for filter functionality
    console.log('Opening filter');
  };

  const handleJobChange = async (threadId, newJobId) => {
    try {
      setSavingThreadId(threadId);
      
      if (newJobId) {
        // Associate thread to job
        await emailJobAssociationService.associateThreadToJob(threadId, newJobId);
        // Update local state
        setJobAssociations(prev => ({
          ...prev,
          [threadId]: newJobId
        }));
      } else {
        // Remove association
        await emailJobAssociationService.removeThreadAssociation(threadId);
        // Update local state
        setJobAssociations(prev => {
          const updated = { ...prev };
          delete updated[threadId];
          return updated;
        });
      }
      
      // Close edit mode
      setEditingThreadId(null);
    } catch (error) {
      console.error('Error updating job association:', error);
      alert('Failed to update job association. Please try again.');
    } finally {
      setSavingThreadId(null);
    }
  };

  const handleJobCellClick = (e, threadId) => {
    e.stopPropagation(); // Prevent row click
    if (!savingThreadId) {
      setEditingThreadId(threadId);
    }
  };

  const filteredThreads = threads.filter(thread => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const latestMessage = thread.messages && thread.messages.length > 0 
      ? thread.messages[thread.messages.length - 1] 
      : null;
    return (
      (thread.subject || '').toLowerCase().includes(query) ||
      (latestMessage?.from || '').toLowerCase().includes(query) ||
      (latestMessage?.body || '').toLowerCase().includes(query)
    );
  });

  const isAllSelected = filteredThreads.length > 0 && selectedThreads.size === filteredThreads.length;
  const isIndeterminate = selectedThreads.size > 0 && selectedThreads.size < filteredThreads.length;

  if (threads.length === 0 && !loading) {
    return (
      <Box p={3}>
        <Typography variant="body2" color="text.secondary">
          No threads found. Check the browser console for details.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff' }}>
      {/* Toolbar with Search and Action Buttons */}
      <Toolbar
        sx={{
          borderBottom: '1px solid #e0e0e0',
          backgroundColor: '#ffffff',
          px: 2,
          minHeight: '64px !important',
          justifyContent: 'space-between',
        }}
      >
        <TextField
          placeholder="Search"
          variant="outlined"
          size="small"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#666' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            width: '300px',
            '& .MuiOutlinedInput-root': {
              backgroundColor: '#fafafa',
            },
          }}
        />
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          {selectedThreads.size > 0 && (
            <Button
              onClick={handleDeleteSelected}
              sx={{
                backgroundColor: '#ffebee',
                color: '#c62828',
                textTransform: 'none',
                fontWeight: 500,
                '&:hover': {
                  backgroundColor: '#ffcdd2',
                },
              }}
            >
              Delete
            </Button>
          )}
          <Button
            onClick={handleRefresh}
            disabled={loading}
            sx={{
              backgroundColor: 'white',
              color: 'text.primary',
              border: '1px solid #e0e0e0',
              textTransform: 'none',
              fontWeight: 500,
              minWidth: '40px',
              width: '40px',
              height: '40px',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              '&:hover': {
                backgroundColor: '#f5f5f5',
              },
            }}
            title="Refresh"
          >
            <RefreshIcon />
          </Button>
          <Button
            startIcon={<FilterIcon />}
            onClick={handleFilter}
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
            Filter
          </Button>
          <Button
            startIcon={<MarkReadIcon />}
            onClick={handleMarkAllAsRead}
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
            Mark all as read
          </Button>
        </Box>
      </Toolbar>

      <TableContainer sx={{ flex: 1, overflowY: 'auto' }}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" sx={{ backgroundColor: '#fafafa' }}>
                <Checkbox
                  checked={isAllSelected}
                  indeterminate={isIndeterminate}
                  onChange={handleSelectAll}
                />
              </TableCell>
              <TableCell sx={{ backgroundColor: '#fafafa', fontWeight: 600 }}>Name</TableCell>
              <TableCell sx={{ backgroundColor: '#fafafa', fontWeight: 600 }}>Email</TableCell>
              <TableCell sx={{ backgroundColor: '#fafafa', fontWeight: 600 }}>Subject</TableCell>
              <TableCell sx={{ backgroundColor: '#fafafa', fontWeight: 600 }}>Linked Job</TableCell>
              <TableCell sx={{ backgroundColor: '#fafafa', fontWeight: 600 }}>Date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredThreads.map((thread) => {
              const latestMessage = thread.messages && thread.messages.length > 0 
                ? thread.messages[thread.messages.length - 1] 
                : null;
              if (!latestMessage) return null;
              
              // Get external participants (excluding the logged-in user)
              const externalParticipant = getExternalParticipants(thread);
              const name = externalParticipant.name;
              const email = externalParticipant.email;
              // Get initials from the first participant's name (remove "+X more" part)
              const firstName = externalParticipant.allParticipants.length > 0 
                ? externalParticipant.allParticipants[0].name 
                : name.split(' (+')[0]; // Remove "+X more" if present
              const initials = getInitials(firstName);
              const isSelected = selectedThreads.has(thread.id);
              // Create tooltip with all participants
              const allParticipantsText = externalParticipant.allParticipants.length > 0
                ? externalParticipant.allParticipants.map(p => `${p.name} <${p.email}>`).join('\n')
                : email;
              return (
                <TableRow
                  key={thread.id}
                  hover
                  onClick={() => onEmailSelect && onEmailSelect({ thread, email: latestMessage })}
                  sx={{ cursor: 'pointer', backgroundColor: isSelected ? '#f5f5f5' : 'inherit' }}
                >
                  <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isSelected}
                      onChange={() => handleSelectThread(thread.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: '#009CB8', fontSize: '12px' }}>
                        {initials}
                      </Avatar>
                      <Typography 
                        variant="body2" 
                        fontWeight={thread.hasUnread ? 600 : 400}
                        sx={{ 
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '150px',
                          color: thread.hasUnread ? '#4FC3F7' : 'inherit',
                        }}
                        title={allParticipantsText}
                      >
                        {truncateText(name, 30)}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography 
                      variant="body2" 
                      color={thread.hasUnread ? '#4FC3F7' : 'text.secondary'}
                      fontWeight={thread.hasUnread ? 600 : 400}
                      sx={{ 
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '200px',
                      }}
                      title={allParticipantsText}
                    >
                      {truncateText(email, 30)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {thread.messageCount > 1 && (
                        <ForumIcon 
                          sx={{ 
                            fontSize: '18px', 
                            color: thread.hasUnread ? '#4FC3F7' : '#666',
                            flexShrink: 0,
                          }} 
                        />
                      )}
                      <Typography 
                        variant="body2" 
                        fontWeight={thread.hasUnread ? 600 : 400}
                        sx={{ color: thread.hasUnread ? '#4FC3F7' : 'inherit' }}
                      >
                        {thread.subject || '(No Subject)'}
                      </Typography>
                      {thread.messageCount > 1 && (
                        <Chip 
                          label={thread.messageCount} 
                          size="small" 
                          color="primary" 
                          sx={{ height: '20px', fontSize: '10px' }} 
                        />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {editingThreadId === thread.id ? (
                      <Select
                        value={jobAssociations[thread.id] || ''}
                        onChange={(e) => handleJobChange(thread.id, e.target.value)}
                        onBlur={() => setEditingThreadId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setEditingThreadId(null);
                          }
                        }}
                        autoFocus
                        size="small"
                        disabled={savingThreadId === thread.id}
                        input={<OutlinedInput />}
                        sx={{
                          minWidth: 150,
                          maxWidth: 200,
                          '& .MuiSelect-select': {
                            py: 0.5,
                            fontSize: '0.875rem',
                          },
                        }}
                      >
                        <MenuItem value="">
                          <em>-</em>
                        </MenuItem>
                        {jobOptions.map((job) => (
                          <MenuItem key={job} value={job} sx={{ fontSize: '0.875rem' }}>
                            {job}
                          </MenuItem>
                        ))}
                      </Select>
                    ) : (
                      <Typography
                        variant="body2"
                        onClick={(e) => handleJobCellClick(e, thread.id)}
                        sx={{
                          cursor: 'pointer',
                          color: jobAssociations[thread.id] ? '#009CB8' : 'text.secondary',
                          '&:hover': {
                            textDecoration: jobAssociations[thread.id] ? 'underline' : 'none',
                            color: jobAssociations[thread.id] ? '#007B9A' : 'text.secondary',
                          },
                        }}
                      >
                        {jobAssociations[thread.id] || '-'}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {latestMessage.date ? new Date(latestMessage.date).toLocaleString() : 'No date'}
                    </Typography>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default EmailList;

