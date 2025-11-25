package com.emailclient.model;

import java.time.LocalDateTime;
import java.util.List;

public class Email {
    private String id;
    private String subject;
    private String body;
    private String from;
    private List<String> to;
    private List<String> cc;
    private List<String> bcc;
    private LocalDateTime date;
    private boolean unread;
    private String threadId;
    
    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    
    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
    
    public String getFrom() { return from; }
    public void setFrom(String from) { this.from = from; }
    
    public List<String> getTo() { return to; }
    public void setTo(List<String> to) { this.to = to; }
    
    public List<String> getCc() { return cc; }
    public void setCc(List<String> cc) { this.cc = cc; }
    
    public List<String> getBcc() { return bcc; }
    public void setBcc(List<String> bcc) { this.bcc = bcc; }
    
    public LocalDateTime getDate() { return date; }
    public void setDate(LocalDateTime date) { this.date = date; }
    
    public boolean isUnread() { return unread; }
    public void setUnread(boolean unread) { this.unread = unread; }
    
    public String getThreadId() { return threadId; }
    public void setThreadId(String threadId) { this.threadId = threadId; }
}

