package com.emailclient.service;

import com.emailclient.model.Email;
import com.emailclient.model.EmailJobAssociation;
import com.emailclient.model.EmailJobAssociations;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class EmailJobAssociationService {
    
    private static final String DATA_DIR = "data";
    private static final String DATA_FILE = "email_job_associations.json";
    private final ObjectMapper objectMapper;
    private final Path dataFilePath;
    
    @Autowired(required = false)
    private NylasService nylasService; // Optional - only used for validation
    
    public EmailJobAssociationService() {
        this.objectMapper = new ObjectMapper();
        this.dataFilePath = Paths.get(DATA_DIR, DATA_FILE);
        initializeDataFile();
    }
    
    private void initializeDataFile() {
        try {
            // Create data directory if it doesn't exist
            Path dataDir = Paths.get(DATA_DIR);
            if (!Files.exists(dataDir)) {
                Files.createDirectories(dataDir);
            }
            
            // Create empty JSON file if it doesn't exist
            if (!Files.exists(dataFilePath)) {
                EmailJobAssociations emptyAssociations = new EmailJobAssociations();
                objectMapper.writerWithDefaultPrettyPrinter().writeValue(dataFilePath.toFile(), emptyAssociations);
            }
        } catch (IOException e) {
            System.err.println("Error initializing data file: " + e.getMessage());
        }
    }
    
    private EmailJobAssociations readAssociations() throws IOException {
        if (!Files.exists(dataFilePath)) {
            return new EmailJobAssociations();
        }
        
        File file = dataFilePath.toFile();
        if (file.length() == 0) {
            return new EmailJobAssociations();
        }
        
        return objectMapper.readValue(file, EmailJobAssociations.class);
    }
    
    private void writeAssociations(EmailJobAssociations associations) throws IOException {
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(dataFilePath.toFile(), associations);
    }
    
    /**
     * Associates an email to a job with optional validation against thread association
     * @param emailId The email ID to associate
     * @param jobId The job ID to associate with
     * @param grantId Optional grant ID for validation (can be null)
     * @return AssociationResult containing success status and optional warning message
     */
    public AssociationResult associateEmailToJob(String emailId, String jobId, String grantId) throws IOException {
        String warningMessage = null;
        
        // If grantId is provided and NylasService is available, validate against thread
        if (grantId != null && nylasService != null) {
            try {
                Email email = nylasService.getEmail(grantId, emailId);
                if (email != null && email.getThreadId() != null) {
                    String threadJobId = getJobForThread(email.getThreadId());
                    if (threadJobId != null && !threadJobId.equals(jobId)) {
                        warningMessage = String.format(
                            "WARNING: Email belongs to thread '%s' which is associated with job '%s', " +
                            "but this email is being associated with job '%s'. This may cause confusion.",
                            email.getThreadId(), threadJobId, jobId);
                        System.out.println(warningMessage);
                    }
                }
            } catch (Exception e) {
                // If we can't fetch the email, log but don't fail
                System.out.println("Could not validate email association: " + e.getMessage());
            }
        }
        
        // Proceed with association regardless of validation result
        EmailJobAssociations associations = readAssociations();
        
        // Remove any existing association for this email
        associations.setAssociations(
            associations.getAssociations().stream()
                .filter(a -> !emailId.equals(a.getEmailId()))
                .collect(Collectors.toList())
        );
        
        // Add new association
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        EmailJobAssociation association = new EmailJobAssociation(emailId, jobId, timestamp);
        associations.getAssociations().add(association);
        
        writeAssociations(associations);
        
        return new AssociationResult(true, warningMessage);
    }
    
    // Keep the old method signature for backward compatibility
    public void associateEmailToJob(String emailId, String jobId) throws IOException {
        associateEmailToJob(emailId, jobId, null);
    }
    
    public String getJobForEmail(String emailId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        return associations.getAssociations().stream()
            .filter(a -> a.getEmailId().equals(emailId))
            .map(EmailJobAssociation::getJobId)
            .findFirst()
            .orElse(null);
    }
    
    public List<EmailJobAssociation> getAllAssociations() throws IOException {
        return readAssociations().getAssociations();
    }
    
    public List<String> getEmailIdsForJob(String jobId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        return associations.getAssociations().stream()
            .filter(a -> a.getJobId().equals(jobId))
            .map(EmailJobAssociation::getEmailId)
            .collect(Collectors.toList());
    }
    
    public void removeAssociation(String emailId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        associations.setAssociations(
            associations.getAssociations().stream()
                .filter(a -> !a.getEmailId().equals(emailId))
                .collect(Collectors.toList())
        );
        
        writeAssociations(associations);
    }
    
    // Thread-based association methods
    public void associateThreadToJob(String threadId, String jobId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        // Remove any existing association for this thread
        associations.setAssociations(
            associations.getAssociations().stream()
                .filter(a -> !threadId.equals(a.getThreadId()))
                .collect(Collectors.toList())
        );
        
        // Add new association
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        EmailJobAssociation association = new EmailJobAssociation(threadId, jobId, timestamp, true);
        associations.getAssociations().add(association);
        
        writeAssociations(associations);
    }
    
    public String getJobForThread(String threadId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        return associations.getAssociations().stream()
            .filter(a -> threadId.equals(a.getThreadId()))
            .map(EmailJobAssociation::getJobId)
            .findFirst()
            .orElse(null);
    }
    
    public List<String> getThreadIdsForJob(String jobId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        return associations.getAssociations().stream()
            .filter(a -> a.getJobId().equals(jobId) && a.getThreadId() != null)
            .map(EmailJobAssociation::getThreadId)
            .collect(Collectors.toList());
    }
    
    public void removeThreadAssociation(String threadId) throws IOException {
        EmailJobAssociations associations = readAssociations();
        
        associations.setAssociations(
            associations.getAssociations().stream()
                .filter(a -> !threadId.equals(a.getThreadId()))
                .collect(Collectors.toList())
        );
        
        writeAssociations(associations);
    }
    
    /**
     * Result class for association operations
     */
    public static class AssociationResult {
        private final boolean success;
        private final String warningMessage;
        
        public AssociationResult(boolean success, String warningMessage) {
            this.success = success;
            this.warningMessage = warningMessage;
        }
        
        public boolean isSuccess() {
            return success;
        }
        
        public String getWarningMessage() {
            return warningMessage;
        }
    }
}

