package com.emailclient.service;

import com.emailclient.model.Email;
import com.emailclient.model.Thread;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class NylasService {
    
    @Value("${nylas.api.key}")
    private String apiKey;
    
    @Value("${nylas.api.url}")
    private String apiUrl;
    
    private final RestTemplate restTemplate;
    
    public NylasService() {
        this.restTemplate = new RestTemplate();
    }
    
    private HttpHeaders createHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer " + apiKey);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return headers;
    }
    
    public List<Thread> getThreads(String grantId, String folder) {
        try {
            // Get user's email addresses (primary + aliases) from grant first (for filtering)
            // Don't fail if it doesn't work - filtering will use fallback logic
            List<String> userEmails = new ArrayList<>();
            try {
                userEmails = getUserEmailsFromGrant(grantId);
                System.out.println("DEBUG: User emails from grant: " + userEmails);
            } catch (Exception e) {
                System.err.println("DEBUG: Could not get user emails, continuing without them: " + e.getMessage());
                // Continue without user emails - filtering will use fallback logic
            }
            System.out.println("DEBUG: Requested folder: " + folder);
            
            // Handle drafts separately - fetch from /drafts endpoint
            if ("drafts".equalsIgnoreCase(folder)) {
                String draftsUrl = apiUrl + "/v3/grants/" + grantId + "/drafts";
                HttpEntity<String> entity = new HttpEntity<>(createHeaders());
                try {
                    ResponseEntity<Map> response = restTemplate.exchange(
                        draftsUrl, HttpMethod.GET, entity, Map.class);
                    List<Email> drafts = parseEmailsFromResponse(response.getBody());
                    return groupEmailsIntoThreads(drafts);
                } catch (Exception e) {
                    System.err.println("DEBUG: Error fetching drafts: " + e.getMessage());
                    e.printStackTrace();
                    return new ArrayList<>();
                }
            }
            
            // Always use /messages endpoint and group by thread_id (as per user's requirement)
            // This approach: 1) Fetches all emails, 2) Groups them by thread_id, 3) Returns threads
            System.out.println("DEBUG: Using /messages endpoint to fetch all emails and group by thread_id");
            return getThreadsFromMessages(grantId, folder, userEmails);
        } catch (Exception e) {
            System.err.println("DEBUG: ERROR in getThreads: " + e.getMessage());
            e.printStackTrace();
            return new ArrayList<>();
        }
    }
    
    private List<Thread> getThreadsFromMessages(String grantId, String folder, List<String> userEmails) {
        try {
            // For other folders, fetch from /messages endpoint and group by thread
        String url = UriComponentsBuilder
                .fromHttpUrl(apiUrl + "/v3/grants/" + grantId + "/messages")
                .queryParam("limit", 100)
            .toUriString();
            
            System.out.println("DEBUG: Fetching messages from: " + url);
            HttpEntity<String> entity = new HttpEntity<>(createHeaders());
            ResponseEntity<Map> response = restTemplate.exchange(
                url, HttpMethod.GET, entity, Map.class);
            
            System.out.println("DEBUG: Response status: " + response.getStatusCode());
            Map<String, Object> responseBody = response.getBody();
            System.out.println("DEBUG: Response body is null: " + (responseBody == null));
            if (responseBody != null) {
                System.out.println("DEBUG: Response body keys: " + responseBody.keySet());
            }
            
            // Parse response and convert to Email objects
            List<Email> allEmails = parseEmailsFromResponse(responseBody);
            System.out.println("DEBUG: Total emails fetched: " + allEmails.size());
        
        // IMPORTANT: Group ALL emails into threads FIRST (don't filter by folder yet)
        // This ensures threads contain all messages (sent + received), preserving thread integrity
        System.out.println("DEBUG: Grouping all emails into threads (preserving all messages in each thread)");
        List<Thread> threads = groupEmailsIntoThreads(allEmails);
        System.out.println("DEBUG: Created " + threads.size() + " threads from " + allEmails.size() + " emails");
        
        // Handle deleted folder separately (return empty for now)
        if ("deleted".equalsIgnoreCase(folder)) {
            System.out.println("DEBUG: Deleted folder requested, returning empty list");
            return new ArrayList<>();
        }
        
        // NOW filter threads based on folder (but keep all messages in each thread)
        List<Thread> filteredThreads = filterThreadsByFolder(threads, folder, userEmails);
        System.out.println("DEBUG: Filtered to " + filteredThreads.size() + " threads for folder: " + folder);
        
        return filteredThreads;
        } catch (Exception e) {
            System.err.println("DEBUG: ERROR in getThreadsFromMessages: " + e.getMessage());
            e.printStackTrace();
            return new ArrayList<>();
        }
    }
    
    private List<Thread> filterThreadsByFolder(List<Thread> threads, String folder, String userEmail) {
        // Convert single email to list for compatibility
        List<String> userEmails = new ArrayList<>();
        if (userEmail != null && !userEmail.isEmpty()) {
            userEmails.add(userEmail.trim().toLowerCase());
        }
        return filterThreadsByFolder(threads, folder, userEmails);
    }
    
    private List<Thread> filterThreadsByFolder(List<Thread> threads, String folder, List<String> userEmails) {
        if (folder == null || folder.isEmpty()) {
            return threads;
        }
        
        System.out.println("DEBUG: filterThreadsByFolder - filtering " + threads.size() + " threads for folder: " + folder);
        System.out.println("DEBUG: User emails for filtering: " + userEmails);
        
        // Helper method to check if an email belongs to the user
        java.util.function.Predicate<String> isUserEmail = (email) -> {
            if (email == null || userEmails == null || userEmails.isEmpty()) {
                return false;
            }
            String emailLower = email.trim().toLowerCase();
            return userEmails.stream().anyMatch(userEmail -> 
                userEmail.trim().toLowerCase().equals(emailLower)
            );
        };
        
        if ("sent".equalsIgnoreCase(folder)) {
            // Include thread if ANY message in thread is sent by user
            // IMPORTANT: If userEmails is empty, we can't filter properly, so include all threads
            if (userEmails == null || userEmails.isEmpty()) {
                System.out.println("DEBUG: WARNING - userEmails is empty, cannot filter sent threads properly. Including all threads.");
                return threads;
            }
            
            List<Thread> filtered = threads.stream()
                .filter(thread -> {
                    if (thread.getMessages() == null || thread.getMessages().isEmpty()) {
                        System.out.println("DEBUG: Filtering out thread " + thread.getId() + " - no messages");
                        return false;
                    }
                    // Check if ANY message in thread is sent by user (matches any user email)
                    boolean hasSentMessage = thread.getMessages().stream()
                        .anyMatch(email -> {
                            String fromEmail = email.getFrom();
                            if (fromEmail == null) {
                                return false;
                            }
                            return isUserEmail.test(fromEmail);
                        });
                    if (!hasSentMessage) {
                        System.out.println("DEBUG: Filtering out thread " + thread.getId() + " - no sent messages by user");
                    } else {
                        System.out.println("DEBUG: Including thread " + thread.getId() + " - has sent message by user");
                    }
                    return hasSentMessage;
                })
                .collect(Collectors.toList());
            System.out.println("DEBUG: Filtered sent threads: " + filtered.size());
            return filtered;
        } else if ("inbox".equalsIgnoreCase(folder)) {
            // Include thread if ANY message in thread is NOT sent by user (received)
            // IMPORTANT: If userEmails is empty, we can't filter properly, so include all threads
            if (userEmails == null || userEmails.isEmpty()) {
                System.out.println("DEBUG: WARNING - userEmails is empty, cannot filter inbox threads properly. Including all threads.");
                return threads;
            }
            
            List<Thread> filtered = threads.stream()
                .filter(thread -> {
                    if (thread.getMessages() == null || thread.getMessages().isEmpty()) {
                        System.out.println("DEBUG: Filtering out thread " + thread.getId() + " - no messages");
                        return false;
                    }
                    // Check if ANY message in thread is received (not sent by user)
                    boolean hasReceivedMessage = thread.getMessages().stream()
                        .anyMatch(email -> {
                            String fromEmail = email.getFrom();
                            if (fromEmail == null) {
                                return true; // Null from email is considered received
                            }
                            // Message is received if "from" is NOT any of the user's emails
                            boolean isReceived = !isUserEmail.test(fromEmail);
                            if (!isReceived) {
                                System.out.println("DEBUG: Thread " + thread.getId() + " - message from user: " + fromEmail);
                            }
                            return isReceived;
                        });
                    if (!hasReceivedMessage) {
                        System.out.println("DEBUG: Filtering out thread " + thread.getId() + " - all messages are sent by user");
                    } else {
                        System.out.println("DEBUG: Including thread " + thread.getId() + " - has received message");
                    }
                    return hasReceivedMessage;
                })
                .collect(Collectors.toList());
            System.out.println("DEBUG: Filtered inbox threads: " + filtered.size());
            return filtered;
        } else if ("deleted".equalsIgnoreCase(folder)) {
            return new ArrayList<>();
        }
        
        return threads;
    }
    
    private List<Thread> groupEmailsIntoThreads(List<Email> emails) {
        Map<String, List<Email>> threadMap = new HashMap<>();
        
        // Group emails by threadId
        for (Email email : emails) {
            String threadId = email.getThreadId();
            if (threadId == null || threadId.isEmpty()) {
                // If no threadId, use email ID as threadId (single message thread)
                threadId = email.getId();
            }
            
            threadMap.computeIfAbsent(threadId, k -> new ArrayList<>()).add(email);
        }
        
        // Convert to Thread objects
        List<Thread> threads = new ArrayList<>();
        for (Map.Entry<String, List<Email>> entry : threadMap.entrySet()) {
            Thread thread = new Thread();
            thread.setId(entry.getKey());
            
            List<Email> messages = entry.getValue();
            // Sort messages by date (oldest first)
            messages.sort((a, b) -> {
                if (a.getDate() == null && b.getDate() == null) return 0;
                if (a.getDate() == null) return -1;
                if (b.getDate() == null) return 1;
                return a.getDate().compareTo(b.getDate());
            });
            
            thread.setMessages(messages);
            thread.setMessageCount(messages.size());
            
            // Set subject from first message
            if (!messages.isEmpty()) {
                thread.setSubject(messages.get(0).getSubject());
            }
            
            // Check if thread has unread messages
            boolean hasUnread = messages.stream().anyMatch(Email::isUnread);
            thread.setHasUnread(hasUnread);
            
            // Set latest message date
            if (!messages.isEmpty()) {
                Email latestMessage = messages.get(messages.size() - 1);
                if (latestMessage.getDate() != null) {
                    thread.setLatestMessageDate(latestMessage.getDate().toString());
                }
            }
            
            threads.add(thread);
        }
        
        // Sort threads by latest message date (newest first)
        threads.sort((a, b) -> {
            if (a.getLatestMessageDate() == null && b.getLatestMessageDate() == null) return 0;
            if (a.getLatestMessageDate() == null) return 1;
            if (b.getLatestMessageDate() == null) return -1;
            return b.getLatestMessageDate().compareTo(a.getLatestMessageDate());
        });
        
        return threads;
    }
    
    private List<Thread> parseThreadsFromResponse(Map<String, Object> response) {
        List<Thread> threads = new ArrayList<>();
        
        if (response == null) {
            System.err.println("DEBUG: parseThreadsFromResponse - response is null");
            return threads;
        }
        
        // Nylas v3 API may wrap response in "data" field
        Object dataObj = response.get("data");
        if (dataObj == null) {
            System.err.println("DEBUG: parseThreadsFromResponse - no 'data' field in response");
            return threads;
        }
        
        List<Map<String, Object>> data;
        if (dataObj instanceof List) {
            data = (List<Map<String, Object>>) dataObj;
        } else {
            System.err.println("DEBUG: parseThreadsFromResponse - 'data' is not a List");
            return threads;
        }
        
        for (Map<String, Object> threadData : data) {
            Thread thread = new Thread();
            
            // Parse thread ID
            Object idObj = threadData.get("id");
            if (idObj != null) {
                thread.setId(idObj.toString());
            }
            
            // Parse subject
            Object subjectObj = threadData.get("subject");
            if (subjectObj != null) {
                thread.setSubject(subjectObj.toString());
            }
            
            // Parse messages in thread
            Object messagesObj = threadData.get("messages");
            System.out.println("DEBUG: Thread " + thread.getId() + " has messages field: " + (messagesObj != null));
            if (messagesObj instanceof List) {
                List<Map<String, Object>> messagesData = (List<Map<String, Object>>) messagesObj;
                System.out.println("DEBUG: Thread " + thread.getId() + " has " + messagesData.size() + " messages");
                List<Email> messages = new ArrayList<>();
                for (Map<String, Object> messageData : messagesData) {
                    Email email = parseEmailFromResponse(messageData);
                    messages.add(email);
                }
                // Sort by date
                messages.sort((a, b) -> {
                    if (a.getDate() == null && b.getDate() == null) return 0;
                    if (a.getDate() == null) return -1;
                    if (b.getDate() == null) return 1;
                    return a.getDate().compareTo(b.getDate());
                });
                thread.setMessages(messages);
                thread.setMessageCount(messages.size());
                
                // Check for unread
                boolean hasUnread = messages.stream().anyMatch(Email::isUnread);
                thread.setHasUnread(hasUnread);
                
                // Set latest message date
                if (!messages.isEmpty()) {
                    Email latestMessage = messages.get(messages.size() - 1);
                    if (latestMessage.getDate() != null) {
                        thread.setLatestMessageDate(latestMessage.getDate().toString());
                    }
                }
            } else {
                System.out.println("DEBUG: Thread " + thread.getId() + " messages field is not a List, type: " + (messagesObj != null ? messagesObj.getClass().getName() : "null"));
                // Thread doesn't have messages, set empty list
                thread.setMessages(new ArrayList<>());
                thread.setMessageCount(0);
            }
            
            threads.add(thread);
        }
        
        return threads;
    }
    
    // Keep the old getEmails method for backward compatibility
    public List<Email> getEmails(String grantId, String folder) {
        List<Thread> threads = getThreads(grantId, folder);
        // Flatten threads back to emails (for backward compatibility)
        List<Email> emails = new ArrayList<>();
        for (Thread thread : threads) {
            if (thread.getMessages() != null) {
                emails.addAll(thread.getMessages());
            }
        }
        return emails;
    }
    
    // Get all user email addresses (primary + aliases) from grant
    public List<String> getUserEmailsFromGrant(String grantId) {
        List<String> userEmails = new ArrayList<>();
        
        try {
            String url = apiUrl + "/v3/grants/" + grantId;
            HttpEntity<String> entity = new HttpEntity<>(createHeaders());
            ResponseEntity<Map> response = restTemplate.exchange(
                url, HttpMethod.GET, entity, Map.class);
            
            Map<String, Object> grantData = response.getBody();
            if (grantData != null) {
                // Nylas v3 API may wrap response in "data" field
                if (grantData.containsKey("data")) {
                    grantData = (Map<String, Object>) grantData.get("data");
                }
                
                System.out.println("DEBUG: Grant data keys: " + grantData.keySet());
                
                // METHOD 1: Check for direct "email" field (most common in Nylas v3)
                if (grantData.containsKey("email")) {
                    Object emailObj = grantData.get("email");
                    if (emailObj != null) {
                        String email = emailObj.toString().trim().toLowerCase();
                        if (!email.isEmpty() && !userEmails.contains(email)) {
                            userEmails.add(email);
                            System.out.println("DEBUG: Added email from grant.email field: " + email);
                        }
                    }
                }
                
                // METHOD 2: Check for email_addresses array (Nylas v3 standard - primary + aliases)
                if (grantData.containsKey("email_addresses")) {
                    Object emailAddressesObj = grantData.get("email_addresses");
                    System.out.println("DEBUG: Found email_addresses field, type: " + 
                        (emailAddressesObj != null ? emailAddressesObj.getClass().getName() : "null"));
                    
                    if (emailAddressesObj instanceof List) {
                        @SuppressWarnings("unchecked")
                        List<Object> emailAddresses = (List<Object>) emailAddressesObj;
                        for (Object emailObj : emailAddresses) {
                            if (emailObj instanceof Map) {
                                @SuppressWarnings("unchecked")
                                Map<String, Object> emailMap = (Map<String, Object>) emailObj;
                                // Try "email" field first
                                Object emailValue = emailMap.get("email");
                                if (emailValue == null) {
                                    // Try "address" field as fallback
                                    emailValue = emailMap.get("address");
                                }
                                if (emailValue != null) {
                                    String email = emailValue.toString().trim().toLowerCase();
                                    if (!email.isEmpty() && !userEmails.contains(email)) {
                                        userEmails.add(email);
                                        System.out.println("DEBUG: Added email from email_addresses: " + email);
                                    }
                                }
                            } else if (emailObj instanceof String) {
                                String email = emailObj.toString().trim().toLowerCase();
                                if (!email.isEmpty() && !userEmails.contains(email)) {
                                    userEmails.add(email);
                                    System.out.println("DEBUG: Added email from email_addresses (string): " + email);
                                }
                            }
                        }
                    }
                }
                
                // METHOD 3: Check metadata.email (fallback for single email)
                if (userEmails.isEmpty() && grantData.containsKey("metadata")) {
                    Map<String, Object> metadata = (Map<String, Object>) grantData.get("metadata");
                    if (metadata != null && metadata.containsKey("email")) {
                        String email = metadata.get("email").toString().trim().toLowerCase();
                        if (!email.isEmpty() && !userEmails.contains(email)) {
                            userEmails.add(email);
                            System.out.println("DEBUG: Added email from metadata: " + email);
                        }
                    }
                }
                
                // METHOD 4: Check settings.email (fallback for single email)
                if (userEmails.isEmpty() && grantData.containsKey("settings")) {
                    Map<String, Object> settings = (Map<String, Object>) grantData.get("settings");
                    if (settings != null && settings.containsKey("email")) {
                        String email = settings.get("email").toString().trim().toLowerCase();
                        if (!email.isEmpty() && !userEmails.contains(email)) {
                            userEmails.add(email);
                            System.out.println("DEBUG: Added email from settings: " + email);
                        }
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("DEBUG: Could not get user emails from grant: " + e.getMessage());
            e.printStackTrace();
        }
        
        // METHOD 5: Fallback to messages if grant doesn't have email
        if (userEmails.isEmpty()) {
            try {
                // Try without the "in=sent" parameter first (some providers don't support it)
                String messagesUrl = apiUrl + "/v3/grants/" + grantId + "/messages?limit=5";
                HttpEntity<String> entity = new HttpEntity<>(createHeaders());
                ResponseEntity<Map> messagesResponse = restTemplate.exchange(
                    messagesUrl, HttpMethod.GET, entity, Map.class);
                
                List<Email> emails = parseEmailsFromResponse(messagesResponse.getBody());
                if (emails != null && !emails.isEmpty()) {
                    Set<String> uniqueEmails = new HashSet<>();
                    for (Email email : emails) {
                        if (email.getFrom() != null && !email.getFrom().isEmpty()) {
                            String fromEmail = email.getFrom().trim().toLowerCase();
                            uniqueEmails.add(fromEmail);
                        }
                    }
                    for (String email : uniqueEmails) {
                        if (!userEmails.contains(email)) {
                            userEmails.add(email);
                            System.out.println("DEBUG: Added email from messages (fallback): " + email);
                        }
                    }
                }
            } catch (Exception e) {
                System.err.println("DEBUG: Fallback to messages failed: " + e.getMessage());
            }
        }
        
        System.out.println("DEBUG: Found " + userEmails.size() + " user email(s): " + userEmails);
        return userEmails;
    }
    
    // Backward compatibility: return first email from the list
    public String getUserEmailFromGrant(String grantId) {
        List<String> emails = getUserEmailsFromGrant(grantId);
        return emails.isEmpty() ? null : emails.get(0);
    }
    
    public Email getEmail(String grantId, String messageId) {
        String url = apiUrl + "/v3/grants/" + grantId + "/messages/" + messageId;
        
        HttpEntity<String> entity = new HttpEntity<>(createHeaders());
        ResponseEntity<Map> response = restTemplate.exchange(
            url, HttpMethod.GET, entity, Map.class);
        
        Map<String, Object> responseBody = response.getBody();
        if (responseBody == null) {
            System.err.println("DEBUG: getEmail - response body is null");
            return new Email();
        }
        
        // Nylas v3 API may wrap response in "data" field
        Map<String, Object> emailData = responseBody;
        if (responseBody.containsKey("data")) {
            emailData = (Map<String, Object>) responseBody.get("data");
            System.out.println("DEBUG: getEmail - unwrapped data from response");
        }
        
        System.out.println("DEBUG: getEmail - parsing email data. Keys: " + emailData.keySet());
        return parseEmailFromResponse(emailData);
    }
    
    public Email createEmail(String grantId, Email email) {
        System.out.println("DEBUG: Starting createEmail for grantId: " + grantId);
        
        // Step 1: Create a draft message using the drafts endpoint
        String createUrl = apiUrl + "/v3/grants/" + grantId + "/drafts";
        System.out.println("DEBUG: Step 1 - Creating draft at URL: " + createUrl);
        
        Map<String, Object> payload = new HashMap<>();
        
        // Convert email addresses to Nylas format: [{"email": "user@example.com"}]
        List<Map<String, String>> toList = new ArrayList<>();
        for (String emailAddr : email.getTo()) {
            Map<String, String> emailObj = new HashMap<>();
            emailObj.put("email", emailAddr);
            toList.add(emailObj);
        }
        payload.put("to", toList);
        
        if (email.getCc() != null && !email.getCc().isEmpty()) {
            List<Map<String, String>> ccList = new ArrayList<>();
            for (String emailAddr : email.getCc()) {
                Map<String, String> emailObj = new HashMap<>();
                emailObj.put("email", emailAddr);
                ccList.add(emailObj);
            }
            payload.put("cc", ccList);
        }
        
        if (email.getBcc() != null && !email.getBcc().isEmpty()) {
            List<Map<String, String>> bccList = new ArrayList<>();
            for (String emailAddr : email.getBcc()) {
                Map<String, String> emailObj = new HashMap<>();
                emailObj.put("email", emailAddr);
                bccList.add(emailObj);
            }
            payload.put("bcc", bccList);
        }
        
        payload.put("subject", email.getSubject());
        payload.put("body", email.getBody());
        
        System.out.println("DEBUG: Draft creation payload: " + payload);
        
        HttpEntity<Map<String, Object>> entity = 
            new HttpEntity<>(payload, createHeaders());
        
        // Create the draft
        ResponseEntity<Map> createResponse;
        try {
            System.out.println("DEBUG: Sending POST request to create draft...");
            createResponse = restTemplate.exchange(
            createUrl, HttpMethod.POST, entity, Map.class);
            System.out.println("DEBUG: Draft creation response status: " + createResponse.getStatusCode());
            System.out.println("DEBUG: Draft creation response body: " + createResponse.getBody());
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            System.err.println("DEBUG: ERROR creating draft: " + e.getStatusCode() + " - " + e.getResponseBodyAsString());
            throw new RuntimeException("Failed to create draft: " + e.getStatusCode() + " - " + e.getResponseBodyAsString(), e);
        }
        
        Map<String, Object> responseBody = createResponse.getBody();
        if (responseBody == null) {
            throw new RuntimeException("Failed to create draft: no response body");
        }
        
        // Nylas v3 API responses may be wrapped in a "data" field
        Map<String, Object> draftData = responseBody;
        if (responseBody.containsKey("data")) {
            draftData = (Map<String, Object>) responseBody.get("data");
            System.out.println("DEBUG: Unwrapped draft data from 'data' field");
        }
        
        String draftId = (String) draftData.get("id");
        if (draftId == null) {
            System.err.println("DEBUG: ERROR - No draft ID in response. Full response: " + responseBody);
            throw new RuntimeException("Failed to create draft: no draft ID returned. Response: " + responseBody);
        }
        
        System.out.println("DEBUG: Draft created successfully with ID: " + draftId);
        System.out.println("DEBUG: Draft data: " + draftData);
        
        // Step 2: Try to send the draft using different endpoint structures
        // Try multiple endpoint variations to find the correct send endpoint
        String[] sendEndpointVariations = {
            apiUrl + "/v3/grants/" + grantId + "/drafts/" + draftId + "/send",
            apiUrl + "/v3/grants/" + grantId + "/messages/" + draftId + "/send",
            apiUrl + "/v3/grants/" + grantId + "/send"
        };
        
        ResponseEntity<Map> sendResponse = null;
        String successfulEndpoint = null;
        Exception lastException = null;
        
        // Try each endpoint variation
        for (String sendUrl : sendEndpointVariations) {
            try {
                System.out.println("DEBUG: Step 2 - Trying to send draft at URL: " + sendUrl);
                
                // Try with empty payload first
                Map<String, Object> sendPayload = new HashMap<>();
                HttpEntity<Map<String, Object>> sendEntity = 
                    new HttpEntity<>(sendPayload, createHeaders());
                
                sendResponse = restTemplate.exchange(
                    sendUrl, HttpMethod.POST, sendEntity, Map.class);
                
                System.out.println("DEBUG: Send request successful at: " + sendUrl);
                System.out.println("DEBUG: Send response status: " + sendResponse.getStatusCode());
                System.out.println("DEBUG: Send response body: " + sendResponse.getBody());
                successfulEndpoint = sendUrl;
                break;
                
            } catch (org.springframework.web.client.HttpClientErrorException e) {
                System.out.println("DEBUG: Endpoint " + sendUrl + " failed with: " + e.getStatusCode());
                if (e.getStatusCode().value() == 404) {
                    // 404 means endpoint doesn't exist, try next one
                    lastException = e;
                    continue;
                } else {
                    // Other errors might be valid but indicate a problem
                    System.err.println("DEBUG: ERROR sending draft at " + sendUrl + ": " + e.getStatusCode() + " - " + e.getResponseBodyAsString());
                    lastException = e;
                }
            } catch (Exception e) {
                System.err.println("DEBUG: Unexpected error trying " + sendUrl + ": " + e.getMessage());
                lastException = e;
            }
        }
        
        // If none of the send endpoints worked, fall back to updating with send_at
        if (sendResponse == null) {
            System.out.println("DEBUG: No send endpoint worked, falling back to update with send_at");
            
            String updateUrl = apiUrl + "/v3/grants/" + grantId + "/drafts/" + draftId;
            System.out.println("DEBUG: Step 2 (fallback) - Updating draft to send at URL: " + updateUrl);
            
            Map<String, Object> updatePayload = new HashMap<>();
            
            // Include all the draft fields in the update
            updatePayload.put("to", toList);
            if (email.getCc() != null && !email.getCc().isEmpty()) {
                List<Map<String, String>> ccList = new ArrayList<>();
                for (String emailAddr : email.getCc()) {
                    Map<String, String> emailObj = new HashMap<>();
                    emailObj.put("email", emailAddr);
                    ccList.add(emailObj);
                }
                updatePayload.put("cc", ccList);
            }
            if (email.getBcc() != null && !email.getBcc().isEmpty()) {
                List<Map<String, String>> bccList = new ArrayList<>();
                for (String emailAddr : email.getBcc()) {
                    Map<String, String> emailObj = new HashMap<>();
                    emailObj.put("email", emailAddr);
                    bccList.add(emailObj);
                }
                updatePayload.put("bcc", bccList);
            }
            updatePayload.put("subject", email.getSubject());
            updatePayload.put("body", email.getBody());
            
            // Set send_at to current timestamp (Unix epoch seconds) to send immediately
            long sendAtTimestamp = System.currentTimeMillis() / 1000;
            updatePayload.put("send_at", sendAtTimestamp);
            
            System.out.println("DEBUG: Draft update payload: " + updatePayload);
            System.out.println("DEBUG: send_at timestamp: " + sendAtTimestamp);
            
            HttpEntity<Map<String, Object>> updateEntity = 
                new HttpEntity<>(updatePayload, createHeaders());
            
            try {
                System.out.println("DEBUG: Sending PUT request to update/send draft...");
                sendResponse = restTemplate.exchange(
                    updateUrl, HttpMethod.PUT, updateEntity, Map.class);
                System.out.println("DEBUG: Draft update response status: " + sendResponse.getStatusCode());
                System.out.println("DEBUG: Draft update response body: " + sendResponse.getBody());
            } catch (org.springframework.web.client.HttpClientErrorException e) {
                System.err.println("DEBUG: ERROR updating/sending draft: " + e.getStatusCode() + " - " + e.getResponseBodyAsString());
                throw new RuntimeException("Failed to send email: " + e.getStatusCode() + " - " + e.getResponseBodyAsString(), e);
            }
        }
        
        if (sendResponse == null) {
            throw new RuntimeException("Failed to send email: All send endpoint attempts failed. Last error: " + 
                (lastException != null ? lastException.getMessage() : "Unknown"));
        }
        
        Map<String, Object> sendResponseBody = sendResponse.getBody();
        if (sendResponseBody == null) {
            throw new RuntimeException("Failed to send email: no response body");
        }
        
        // Nylas v3 API responses may be wrapped in a "data" field
        Map<String, Object> emailData = sendResponseBody;
        if (sendResponseBody.containsKey("data")) {
            emailData = (Map<String, Object>) sendResponseBody.get("data");
        }
        
        // Check if the email was actually sent
        String objectType = (String) emailData.get("object");
        System.out.println("DEBUG: Object type after send attempt: " + objectType);
        System.out.println("DEBUG: Successful endpoint used: " + (successfulEndpoint != null ? successfulEndpoint : "update with send_at"));
        System.out.println("DEBUG: Email creation process completed. Final email data: " + emailData);
        
        return parseEmailFromResponse(emailData);
    }
    
    public Email saveDraft(String grantId, Email email) {
        // Create draft without send_at (just save it)
        String createUrl = apiUrl + "/v3/grants/" + grantId + "/drafts";
        
        Map<String, Object> payload = new HashMap<>();
        
        // Convert email addresses to Nylas format: [{"email": "user@example.com"}]
        List<Map<String, String>> toList = new ArrayList<>();
        for (String emailAddr : email.getTo()) {
            Map<String, String> emailObj = new HashMap<>();
            emailObj.put("email", emailAddr);
            toList.add(emailObj);
        }
        payload.put("to", toList);
        
        if (email.getCc() != null && !email.getCc().isEmpty()) {
            List<Map<String, String>> ccList = new ArrayList<>();
            for (String emailAddr : email.getCc()) {
                Map<String, String> emailObj = new HashMap<>();
                emailObj.put("email", emailAddr);
                ccList.add(emailObj);
            }
            payload.put("cc", ccList);
        }
        
        if (email.getBcc() != null && !email.getBcc().isEmpty()) {
            List<Map<String, String>> bccList = new ArrayList<>();
            for (String emailAddr : email.getBcc()) {
                Map<String, String> emailObj = new HashMap<>();
                emailObj.put("email", emailAddr);
                bccList.add(emailObj);
            }
            payload.put("bcc", bccList);
        }
        
        payload.put("subject", email.getSubject());
        payload.put("body", email.getBody());
        // NOTE: Do NOT set send_at here - just save as draft
        
        HttpEntity<Map<String, Object>> entity = 
            new HttpEntity<>(payload, createHeaders());
        
        ResponseEntity<Map> createResponse;
        try {
            createResponse = restTemplate.exchange(
                createUrl, HttpMethod.POST, entity, Map.class);
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            throw new RuntimeException("Failed to save draft: " + e.getStatusCode() + " - " + e.getResponseBodyAsString(), e);
        }
        
        Map<String, Object> responseBody = createResponse.getBody();
        if (responseBody == null) {
            throw new RuntimeException("Failed to save draft: no response body");
        }
        
        // Nylas v3 API responses may be wrapped in a "data" field
        Map<String, Object> draftData = responseBody;
        if (responseBody.containsKey("data")) {
            draftData = (Map<String, Object>) responseBody.get("data");
        }
        
        return parseEmailFromResponse(draftData);
    }
    
    public Email sendDraft(String grantId, String draftId) {
        System.out.println("DEBUG: Attempting to send draft: " + draftId);
        
        // First, fetch the draft to get all its fields
        String getDraftUrl = apiUrl + "/v3/grants/" + grantId + "/drafts/" + draftId;
        ResponseEntity<Map> getDraftResponse;
        Map<String, Object> draftData = null;
        
        try {
            getDraftResponse = restTemplate.exchange(
                getDraftUrl, HttpMethod.GET, new HttpEntity<>(createHeaders()), Map.class);
            
            draftData = getDraftResponse.getBody();
            if (draftData != null && draftData.containsKey("data")) {
                draftData = (Map<String, Object>) draftData.get("data");
            }
            
            System.out.println("DEBUG: Fetched draft data: " + draftData);
        } catch (Exception e) {
            System.err.println("DEBUG: Failed to fetch draft: " + e.getMessage());
            throw new RuntimeException("Failed to fetch draft: " + e.getMessage(), e);
        }
        
        if (draftData == null) {
            throw new RuntimeException("Failed to fetch draft: no data returned");
        }
        
        // Try /messages/send with full email payload
        try {
            String sendUrl = apiUrl + "/v3/grants/" + grantId + "/messages/send";
            System.out.println("DEBUG: Trying send endpoint: " + sendUrl);
            
            Map<String, Object> sendPayload = new HashMap<>();
            
            // Build full email payload from draft data
            if (draftData.containsKey("to")) sendPayload.put("to", draftData.get("to"));
            if (draftData.containsKey("cc")) sendPayload.put("cc", draftData.get("cc"));
            if (draftData.containsKey("bcc")) sendPayload.put("bcc", draftData.get("bcc"));
            if (draftData.containsKey("subject")) sendPayload.put("subject", draftData.get("subject"));
            if (draftData.containsKey("body")) sendPayload.put("body", draftData.get("body"));
            if (draftData.containsKey("reply_to")) sendPayload.put("reply_to", draftData.get("reply_to"));
            if (draftData.containsKey("attachments")) sendPayload.put("attachments", draftData.get("attachments"));
            
            // Also try with draft_id
            sendPayload.put("draft_id", draftId);
            
            System.out.println("DEBUG: Sending full email payload to /messages/send: " + sendPayload);
            
            HttpEntity<Map<String, Object>> sendEntity = 
                new HttpEntity<>(sendPayload, createHeaders());
            
            ResponseEntity<Map> sendResponse = restTemplate.exchange(
                sendUrl, HttpMethod.POST, sendEntity, Map.class);
            
            System.out.println("DEBUG: Send successful at: " + sendUrl);
            System.out.println("DEBUG: Send response: " + sendResponse.getBody());
            
            Map<String, Object> responseBody = sendResponse.getBody();
            if (responseBody != null) {
                Map<String, Object> emailData = responseBody;
                if (responseBody.containsKey("data")) {
                    emailData = (Map<String, Object>) responseBody.get("data");
                }
                
                String objectType = (String) emailData.get("object");
                System.out.println("DEBUG: Object type after send: " + objectType);
                
                if (!"draft".equals(objectType)) {
                    return parseEmailFromResponse(emailData);
                }
            }
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            System.out.println("DEBUG: /messages/send endpoint failed: " + e.getStatusCode() + " - " + e.getResponseBodyAsString());
        }
        
        // Try /drafts/{id}/send with empty payload
        try {
            String sendUrl = apiUrl + "/v3/grants/" + grantId + "/drafts/" + draftId + "/send";
            System.out.println("DEBUG: Trying send endpoint: " + sendUrl);
            
        Map<String, Object> sendPayload = new HashMap<>();
        HttpEntity<Map<String, Object>> sendEntity = 
            new HttpEntity<>(sendPayload, createHeaders());
        
        ResponseEntity<Map> sendResponse = restTemplate.exchange(
            sendUrl, HttpMethod.POST, sendEntity, Map.class);
        
            System.out.println("DEBUG: Send successful at: " + sendUrl);
            System.out.println("DEBUG: Send response: " + sendResponse.getBody());
            
            Map<String, Object> responseBody = sendResponse.getBody();
            if (responseBody != null) {
                Map<String, Object> emailData = responseBody;
                if (responseBody.containsKey("data")) {
                    emailData = (Map<String, Object>) responseBody.get("data");
                }
                
                String objectType = (String) emailData.get("object");
                System.out.println("DEBUG: Object type after send: " + objectType);
                
                if (!"draft".equals(objectType)) {
                    return parseEmailFromResponse(emailData);
                }
            }
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            System.out.println("DEBUG: /drafts/{id}/send endpoint failed: " + e.getStatusCode() + " - " + e.getResponseBodyAsString());
        }
        
        // If all send endpoints fail, throw an error
        throw new RuntimeException("Failed to send draft: All send endpoint attempts failed. The draft may need to be sent manually or there may be an issue with the Nylas API configuration.");
    }
    
    public Email updateEmail(String grantId, String messageId, Email email) {
        String url = apiUrl + "/grants/" + grantId + "/messages/" + messageId;
        
        Map<String, Object> payload = new HashMap<>();
        if (email.getSubject() != null) payload.put("subject", email.getSubject());
        if (email.getBody() != null) payload.put("body", email.getBody());
        
        HttpEntity<Map<String, Object>> entity = 
            new HttpEntity<>(payload, createHeaders());
        
        ResponseEntity<Map> response = restTemplate.exchange(
            url, HttpMethod.PUT, entity, Map.class);
        
        return parseEmailFromResponse(response.getBody());
    }
    
    public void deleteEmail(String grantId, String messageId) {
        String url = apiUrl + "/v3/grants/" + grantId + "/messages/" + messageId;
        
        HttpEntity<String> entity = new HttpEntity<>(createHeaders());
        restTemplate.exchange(url, HttpMethod.DELETE, entity, Void.class);
    }
    
    public List<Map<String, Object>> getGrants(String accessToken) {
        String url = apiUrl + "/v3/grants";
        
        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer " + accessToken);
        headers.setContentType(MediaType.APPLICATION_JSON);
        
        HttpEntity<String> entity = new HttpEntity<>(headers);
        ResponseEntity<Map> response = restTemplate.exchange(
            url, HttpMethod.GET, entity, Map.class);
        
        List<Map<String, Object>> data = (List<Map<String, Object>>) response.getBody().get("data");
        return data != null ? data : new ArrayList<>();
    }
    
    private List<Email> parseEmailsFromResponse(Map<String, Object> response) {
        List<Email> emails = new ArrayList<>();
        
        if (response == null) {
            System.err.println("DEBUG: parseEmailsFromResponse - response is null");
            return emails;
        }
        
        // Nylas v3 API may wrap response in "data" field
        Object dataObj = response.get("data");
        if (dataObj == null) {
            System.err.println("DEBUG: parseEmailsFromResponse - no 'data' field in response. Response keys: " + response.keySet());
            return emails;
        }
        
        List<Map<String, Object>> data;
        if (dataObj instanceof List) {
            data = (List<Map<String, Object>>) dataObj;
        } else {
            System.err.println("DEBUG: parseEmailsFromResponse - 'data' is not a List, it's: " + dataObj.getClass().getName());
            return emails;
        }
        
        System.out.println("DEBUG: parseEmailsFromResponse - found " + data.size() + " emails in response");
        
        if (data != null && !data.isEmpty()) {
            for (Map<String, Object> item : data) {
                Email email = parseEmailFromResponse(item);
                emails.add(email);
                System.out.println("DEBUG: Parsed email - Subject: " + email.getSubject() + ", From: " + email.getFrom() + ", Date: " + email.getDate());
            }
        }
        
        return emails;
    }
    
    private Email parseEmailFromResponse(Map<String, Object> data) {
        if (data == null) {
            System.err.println("DEBUG: parseEmailFromResponse - data is null");
            return new Email();
        }
        
        Email email = new Email();
        
        // Parse ID
        Object idObj = data.get("id");
        if (idObj != null) {
            email.setId(idObj.toString());
        }
        
        // Parse subject
        Object subjectObj = data.get("subject");
        if (subjectObj != null) {
            email.setSubject(subjectObj.toString());
        } else {
            System.out.println("DEBUG: parseEmailFromResponse - no subject found");
        }
        
        // Parse body - try multiple fields
        Object bodyObj = data.get("body");
        if (bodyObj != null) {
            email.setBody(bodyObj.toString());
        } else {
            bodyObj = data.get("body_html");
            if (bodyObj != null) {
                email.setBody(bodyObj.toString());
            } else {
                bodyObj = data.get("snippet");
                if (bodyObj != null) {
                    email.setBody(bodyObj.toString());
                } else {
                    System.out.println("DEBUG: parseEmailFromResponse - no body found. Available keys: " + data.keySet());
                }
            }
        }
        
        // Parse from
        Object fromObj = data.get("from");
        if (fromObj != null) {
            if (fromObj instanceof List) {
                List<Map<String, Object>> fromList = (List<Map<String, Object>>) fromObj;
            if (!fromList.isEmpty()) {
                    Map<String, Object> fromItem = fromList.get(0);
                    Object emailObj = fromItem.get("email");
                    if (emailObj != null) {
                        email.setFrom(emailObj.toString());
                    } else {
                        System.out.println("DEBUG: parseEmailFromResponse - from list item has no email field. Keys: " + fromItem.keySet());
                    }
                }
            } else {
                System.out.println("DEBUG: parseEmailFromResponse - 'from' is not a List, it's: " + fromObj.getClass().getName());
            }
        } else {
            System.out.println("DEBUG: parseEmailFromResponse - no 'from' field found");
        }
        
        // Parse to
        Object toObj = data.get("to");
        if (toObj != null && toObj instanceof List) {
            List<String> toList = new ArrayList<>();
            List<Map<String, Object>> toData = (List<Map<String, Object>>) toObj;
            for (Map<String, Object> toItem : toData) {
                Object emailAddr = toItem.get("email");
                if (emailAddr != null) {
                    toList.add(emailAddr.toString());
                }
            }
            email.setTo(toList);
        }
        
        // Parse cc
        Object ccObj = data.get("cc");
        if (ccObj != null && ccObj instanceof List) {
            List<String> ccList = new ArrayList<>();
            List<Map<String, Object>> ccData = (List<Map<String, Object>>) ccObj;
            for (Map<String, Object> ccItem : ccData) {
                Object emailAddr = ccItem.get("email");
                if (emailAddr != null) {
                    ccList.add(emailAddr.toString());
                }
            }
            email.setCc(ccList);
        }
        
        // Parse bcc
        Object bccObj = data.get("bcc");
        if (bccObj != null && bccObj instanceof List) {
            List<String> bccList = new ArrayList<>();
            List<Map<String, Object>> bccData = (List<Map<String, Object>>) bccObj;
            for (Map<String, Object> bccItem : bccData) {
                Object emailAddr = bccItem.get("email");
                if (emailAddr != null) {
                    bccList.add(emailAddr.toString());
                }
            }
            email.setBcc(bccList);
        }
        
        // Parse date
        Object dateObj = data.get("date");
        if (dateObj != null) {
            try {
                Long timestamp;
                if (dateObj instanceof Number) {
                    timestamp = ((Number) dateObj).longValue();
                } else {
                    timestamp = Long.parseLong(dateObj.toString());
                }
            email.setDate(LocalDateTime.ofInstant(
                Instant.ofEpochSecond(timestamp), ZoneId.systemDefault()));
            } catch (Exception e) {
                System.err.println("DEBUG: parseEmailFromResponse - error parsing date: " + e.getMessage());
            }
        } else {
            System.out.println("DEBUG: parseEmailFromResponse - no 'date' field found");
        }
        
        // Parse unread status
        Object unreadObj = data.get("unread");
        if (unreadObj != null) {
            if (unreadObj instanceof Boolean) {
                email.setUnread((Boolean) unreadObj);
            } else {
                email.setUnread(Boolean.parseBoolean(unreadObj.toString()));
            }
        }
        
        // Parse thread_id
        Object threadIdObj = data.get("thread_id");
        if (threadIdObj != null) {
            email.setThreadId(threadIdObj.toString());
        }
        
        return email;
    }
}

