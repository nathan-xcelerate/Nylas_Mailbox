package com.emailclient.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public class EmailJobAssociation {
    @JsonProperty("emailId")
    private String emailId; // For backward compatibility
    
    @JsonProperty("threadId")
    private String threadId; // Primary identifier for threading
    
    @JsonProperty("jobId")
    private String jobId;
    
    @JsonProperty("createdAt")
    private String createdAt;
    
    public EmailJobAssociation() {}
    
    public EmailJobAssociation(String emailId, String jobId, String createdAt) {
        this.emailId = emailId;
        this.jobId = jobId;
        this.createdAt = createdAt;
    }
    
    public EmailJobAssociation(String threadId, String jobId, String createdAt, boolean isThread) {
        this.threadId = threadId;
        this.jobId = jobId;
        this.createdAt = createdAt;
    }
    
    public String getEmailId() {
        return emailId;
    }
    
    public void setEmailId(String emailId) {
        this.emailId = emailId;
    }
    
    public String getThreadId() {
        return threadId;
    }
    
    public void setThreadId(String threadId) {
        this.threadId = threadId;
    }
    
    public String getJobId() {
        return jobId;
    }
    
    public void setJobId(String jobId) {
        this.jobId = jobId;
    }
    
    public String getCreatedAt() {
        return createdAt;
    }
    
    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }
}

