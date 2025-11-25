package com.emailclient.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public class Thread {
    @JsonProperty("id")
    private String id;
    
    @JsonProperty("subject")
    private String subject;
    
    @JsonProperty("messages")
    private List<Email> messages;
    
    @JsonProperty("hasUnread")
    private boolean hasUnread;
    
    @JsonProperty("messageCount")
    private int messageCount;
    
    @JsonProperty("latestMessageDate")
    private String latestMessageDate;
    
    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    
    public List<Email> getMessages() { return messages; }
    public void setMessages(List<Email> messages) { this.messages = messages; }
    
    public boolean isHasUnread() { return hasUnread; }
    public void setHasUnread(boolean hasUnread) { this.hasUnread = hasUnread; }
    
    public int getMessageCount() { return messageCount; }
    public void setMessageCount(int messageCount) { this.messageCount = messageCount; }
    
    public String getLatestMessageDate() { return latestMessageDate; }
    public void setLatestMessageDate(String latestMessageDate) { this.latestMessageDate = latestMessageDate; }
}

