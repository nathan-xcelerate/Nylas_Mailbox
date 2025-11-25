package com.emailclient.controller;

import com.emailclient.model.EmailJobAssociation;
import com.emailclient.service.EmailJobAssociationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/email-job-associations")
@CrossOrigin(origins = "http://localhost:3000")
public class EmailJobAssociationController {
    
    @Autowired
    private EmailJobAssociationService associationService;
    
    @PostMapping("/associate")
    public ResponseEntity<Map<String, Object>> associateEmailToJob(
            @RequestBody Map<String, String> request) {
        try {
            String emailId = request.get("emailId");
            String jobId = request.get("jobId");
            String grantId = request.get("grantId"); // Optional for validation
            
            if (emailId == null || jobId == null) {
                Map<String, Object> error = new HashMap<>();
                error.put("status", "error");
                error.put("message", "emailId and jobId are required");
                return ResponseEntity.badRequest().body(error);
            }
            
            EmailJobAssociationService.AssociationResult result = 
                associationService.associateEmailToJob(emailId, jobId, grantId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("status", "success");
            response.put("message", "Email associated with job successfully");
            
            // Include warning if present
            if (result.getWarningMessage() != null) {
                response.put("warning", result.getWarningMessage());
            }
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/email/{emailId}")
    public ResponseEntity<Map<String, Object>> getJobForEmail(@PathVariable String emailId) {
        try {
            String jobId = associationService.getJobForEmail(emailId);
            
            Map<String, Object> result = new HashMap<>();
            result.put("emailId", emailId);
            result.put("jobId", jobId);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/all")
    public ResponseEntity<Map<String, Object>> getAllAssociations() {
        try {
            List<EmailJobAssociation> associations = associationService.getAllAssociations();
            
            Map<String, Object> result = new HashMap<>();
            result.put("associations", associations);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/job/{jobId}")
    public ResponseEntity<Map<String, Object>> getEmailsForJob(@PathVariable String jobId) {
        try {
            List<String> emailIds = associationService.getEmailIdsForJob(jobId);
            
            Map<String, Object> result = new HashMap<>();
            result.put("jobId", jobId);
            result.put("emailIds", emailIds);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @DeleteMapping("/email/{emailId}")
    public ResponseEntity<Map<String, String>> removeAssociation(@PathVariable String emailId) {
        try {
            associationService.removeAssociation(emailId);
            
            Map<String, String> result = new HashMap<>();
            result.put("status", "success");
            result.put("message", "Association removed successfully");
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, String> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    // Thread-based association endpoints
    @PostMapping("/thread/associate")
    public ResponseEntity<Map<String, String>> associateThreadToJob(
            @RequestBody Map<String, String> request) {
        try {
            String threadId = request.get("threadId");
            String jobId = request.get("jobId");
            
            if (threadId == null || jobId == null) {
                Map<String, String> error = new HashMap<>();
                error.put("status", "error");
                error.put("message", "threadId and jobId are required");
                return ResponseEntity.badRequest().body(error);
            }
            
            associationService.associateThreadToJob(threadId, jobId);
            
            Map<String, String> result = new HashMap<>();
            result.put("status", "success");
            result.put("message", "Thread associated with job successfully");
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, String> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/thread/{threadId}")
    public ResponseEntity<Map<String, Object>> getJobForThread(@PathVariable String threadId) {
        try {
            String jobId = associationService.getJobForThread(threadId);
            
            Map<String, Object> result = new HashMap<>();
            result.put("threadId", threadId);
            result.put("jobId", jobId);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @GetMapping("/job/{jobId}/threads")
    public ResponseEntity<Map<String, Object>> getThreadsForJob(@PathVariable String jobId) {
        try {
            List<String> threadIds = associationService.getThreadIdsForJob(jobId);
            
            Map<String, Object> result = new HashMap<>();
            result.put("jobId", jobId);
            result.put("threadIds", threadIds);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, Object> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
    
    @DeleteMapping("/thread/{threadId}")
    public ResponseEntity<Map<String, String>> removeThreadAssociation(@PathVariable String threadId) {
        try {
            associationService.removeThreadAssociation(threadId);
            
            Map<String, String> result = new HashMap<>();
            result.put("status", "success");
            result.put("message", "Thread association removed successfully");
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, String> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }
}

