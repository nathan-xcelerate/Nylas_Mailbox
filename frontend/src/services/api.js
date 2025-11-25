import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const emailService = {
  getEmails: (grantId, folder = 'inbox') => api.get(`/emails/${grantId}`, { params: { folder } }),
  getThreads: (grantId, folder = 'inbox') => api.get(`/emails/${grantId}/threads`, { params: { folder } }),
  getThread: (grantId, threadId) => api.get(`/emails/${grantId}/threads/${threadId}`),
  getEmail: (grantId, messageId) => api.get(`/emails/${grantId}/${messageId}`),
  getUserEmail: (grantId) => api.get(`/emails/${grantId}/user-email`),
  getUserEmails: (grantId) => api.get(`/emails/${grantId}/user-emails`),
  createEmail: (grantId, email) => api.post(`/emails/${grantId}`, email),
  saveDraft: (grantId, email) => api.post(`/emails/${grantId}/drafts`, email),
  sendDraft: (grantId, draftId) => api.post(`/emails/${grantId}/drafts/${draftId}/send`),
  updateEmail: (grantId, messageId, email) => 
    api.put(`/emails/${grantId}/${messageId}`, email),
  deleteEmail: (grantId, messageId) => 
    api.delete(`/emails/${grantId}/${messageId}`),
};

export const emailJobAssociationService = {
  associateEmailToJob: (emailId, jobId, grantId = null) => 
    api.post('/email-job-associations/associate', { emailId, jobId, grantId }),
  associateThreadToJob: (threadId, jobId) => 
    api.post('/email-job-associations/thread/associate', { threadId, jobId }),
  getJobForEmail: (emailId) => 
    api.get(`/email-job-associations/email/${emailId}`),
  getJobForThread: (threadId) => 
    api.get(`/email-job-associations/thread/${threadId}`),
  getAllAssociations: () => 
    api.get('/email-job-associations/all'),
  getEmailsForJob: (jobId) => 
    api.get(`/email-job-associations/job/${jobId}`),
  getThreadsForJob: (jobId) => 
    api.get(`/email-job-associations/job/${jobId}/threads`),
  removeAssociation: (emailId) => 
    api.delete(`/email-job-associations/email/${emailId}`),
  removeThreadAssociation: (threadId) => 
    api.delete(`/email-job-associations/thread/${threadId}`),
};

export default api;

