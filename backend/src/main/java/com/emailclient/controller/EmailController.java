package com.emailclient.controller;

import com.emailclient.model.Email;
import com.emailclient.model.Thread;
import com.emailclient.service.NylasService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/emails")
@CrossOrigin(origins = "http://localhost:3000")
public class EmailController {
    
    @Autowired
    private NylasService nylasService;
    
    @GetMapping("/{grantId}")
    public ResponseEntity<List<Email>> getEmails(
            @PathVariable String grantId,
            @RequestParam(required = false, defaultValue = "inbox") String folder) {
        try {
            List<Email> emails = nylasService.getEmails(grantId, folder);
            return ResponseEntity.ok(emails);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    @GetMapping("/{grantId}/threads")
    public ResponseEntity<List<Thread>> getThreads(
            @PathVariable String grantId,
            @RequestParam(required = false, defaultValue = "inbox") String folder) {
        try {
            List<Thread> threads = nylasService.getThreads(grantId, folder);
            System.out.println("DEBUG: Controller returning " + threads.size() + " threads");
            if (!threads.isEmpty()) {
                Thread firstThread = threads.get(0);
                System.out.println("DEBUG: First thread ID: " + firstThread.getId());
                System.out.println("DEBUG: First thread subject: " + firstThread.getSubject());
                System.out.println("DEBUG: First thread messageCount: " + firstThread.getMessageCount());
                System.out.println("DEBUG: First thread messages: " + (firstThread.getMessages() != null ? firstThread.getMessages().size() : "null"));
            }
            return ResponseEntity.ok(threads);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    @GetMapping("/{grantId}/threads/{threadId}")
    public ResponseEntity<Thread> getThread(
            @PathVariable String grantId,
            @PathVariable String threadId) {
        try {
            // Fetch all threads and find the one matching threadId
            List<Thread> threads = nylasService.getThreads(grantId, null);
            Thread thread = threads.stream()
                .filter(t -> t.getId().equals(threadId))
                .findFirst()
                .orElse(null);
            
            if (thread != null) {
                return ResponseEntity.ok(thread);
            } else {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
            }
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    @GetMapping("/{grantId}/{messageId}")
    public ResponseEntity<Email> getEmail(
            @PathVariable String grantId,
            @PathVariable String messageId) {
        try {
            Email email = nylasService.getEmail(grantId, messageId);
            return ResponseEntity.ok(email);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
    }
    
    @PostMapping("/{grantId}")
    public ResponseEntity<Email> createEmail(
            @PathVariable String grantId,
            @RequestBody Email email) {
        try {
            Email created = nylasService.createEmail(grantId, email);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    @PostMapping("/{grantId}/drafts")
    public ResponseEntity<Email> saveDraft(
            @PathVariable String grantId,
            @RequestBody Email email) {
        try {
            Email draft = nylasService.saveDraft(grantId, email);
            return ResponseEntity.status(HttpStatus.CREATED).body(draft);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    @PostMapping("/{grantId}/drafts/{draftId}/send")
    public ResponseEntity<Email> sendDraft(
            @PathVariable String grantId,
            @PathVariable String draftId) {
        try {
            Email sent = nylasService.sendDraft(grantId, draftId);
            return ResponseEntity.ok(sent);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    @PutMapping("/{grantId}/{messageId}")
    public ResponseEntity<Email> updateEmail(
            @PathVariable String grantId,
            @PathVariable String messageId,
            @RequestBody Email email) {
        try {
            Email updated = nylasService.updateEmail(grantId, messageId, email);
            return ResponseEntity.ok(updated);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    @DeleteMapping("/{grantId}/{messageId}")
    public ResponseEntity<Void> deleteEmail(
            @PathVariable String grantId,
            @PathVariable String messageId) {
        try {
            nylasService.deleteEmail(grantId, messageId);
            return ResponseEntity.noContent().build();
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    @GetMapping("/{grantId}/user-email")
    public ResponseEntity<Map<String, String>> getUserEmail(@PathVariable String grantId) {
        try {
            String userEmail = nylasService.getUserEmailFromGrant(grantId);
            Map<String, String> response = new java.util.HashMap<>();
            response.put("email", userEmail != null ? userEmail : "");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, String> error = new java.util.HashMap<>();
            error.put("email", "");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/{grantId}/user-emails")
    public ResponseEntity<Map<String, Object>> getUserEmails(@PathVariable String grantId) {
        try {
            java.util.List<String> userEmails = nylasService.getUserEmailsFromGrant(grantId);
            Map<String, Object> response = new java.util.HashMap<>();
            response.put("emails", userEmails != null ? userEmails : new java.util.ArrayList<>());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new java.util.HashMap<>();
            error.put("emails", new java.util.ArrayList<>());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
}

