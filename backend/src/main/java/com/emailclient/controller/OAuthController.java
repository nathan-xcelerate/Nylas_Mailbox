package com.emailclient.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:3000")
public class OAuthController {
    
    @Value("${nylas.client.id}")
    private String clientId;
    
    @Value("${nylas.client.secret}")
    private String clientSecret;
    
    @Value("${nylas.redirect.uri}")
    private String redirectUri;
    
    @Value("${nylas.api.url}")
    private String apiUrl;
    
    private final RestTemplate restTemplate;
    
    public OAuthController() {
        this.restTemplate = new RestTemplate();
    }
    
    @GetMapping("/connect/{provider}")
    public ResponseEntity<Map<String, String>> getAuthUrl(@PathVariable String provider) {
        // Map frontend provider names to Nylas provider names
        // For Nylas API v3, provider names: "google" for Gmail, "microsoft" for Office365
        String nylasProvider;
        if ("gmail".equalsIgnoreCase(provider) || "google".equalsIgnoreCase(provider)) {
            // Nylas API v3 uses "google" as the provider name for Gmail/Google accounts
            nylasProvider = "google";
        } else if ("microsoft".equalsIgnoreCase(provider) || "office365".equalsIgnoreCase(provider)) {
            nylasProvider = "microsoft";
        } else {
            Map<String, String> error = new HashMap<>();
            error.put("error", "Unsupported provider: " + provider);
            return ResponseEntity.badRequest().body(error);
        }
        
        System.out.println("DEBUG: getAuthUrl - Input provider: " + provider);
        System.out.println("DEBUG: getAuthUrl - Mapped to Nylas provider: " + nylasProvider);
        
        // For Nylas API v3, the endpoint is /v3/connect/auth
        String baseUrl = apiUrl.endsWith("/") ? apiUrl.substring(0, apiUrl.length() - 1) : apiUrl;
        String connectUrl = baseUrl + "/v3/connect/auth";
        
        String authUrl = UriComponentsBuilder
            .fromHttpUrl(connectUrl)
            .queryParam("client_id", clientId)
            .queryParam("redirect_uri", redirectUri)
            .queryParam("response_type", "code")
            .queryParam("scopes", "email.read_only,email.send,email.modify")
            .queryParam("provider", nylasProvider)
            .toUriString();
        
        System.out.println("DEBUG: Generated auth URL: " + authUrl);
        System.out.println("DEBUG: Provider: " + nylasProvider);
        System.out.println("DEBUG: API URL base: " + apiUrl);
        
        Map<String, String> response = new HashMap<>();
        response.put("authUrl", authUrl);
        return ResponseEntity.ok(response);
    }
    
    @PostMapping("/callback")
    public ResponseEntity<Map<String, String>> handleCallback(@RequestBody Map<String, String> request) {
        String code = request.get("code");
        
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        
        Map<String, String> body = new HashMap<>();
        body.put("client_id", clientId);
        body.put("client_secret", clientSecret);
        body.put("redirect_uri", redirectUri);
        body.put("grant_type", "authorization_code");
        body.put("code", code);
        
        HttpEntity<Map<String, String>> entity = new HttpEntity<>(body, headers);
        
        try {
            // For Nylas API v3, the endpoint is /v3/connect/token
            String baseUrl = apiUrl.endsWith("/") ? apiUrl.substring(0, apiUrl.length() - 1) : apiUrl;
            String tokenUrl = baseUrl + "/v3/connect/token";
            
            System.out.println("DEBUG: Token URL: " + tokenUrl);
            System.out.println("DEBUG: API URL base: " + apiUrl);
            
            ResponseEntity<Map> response = restTemplate.exchange(
                tokenUrl,
                HttpMethod.POST,
                entity,
                Map.class
            );
            
            Map<String, Object> responseBody = response.getBody();
            String grantId = (String) responseBody.get("grant_id");
            
            Map<String, String> result = new HashMap<>();
            result.put("grantId", grantId);
            result.put("status", "success");
            
            return ResponseEntity.ok(result);
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            e.printStackTrace();
            Map<String, String> error = new HashMap<>();
            error.put("status", "error");
            
            // Log full error details for debugging
            System.out.println("DEBUG: OAuth callback error - Status: " + e.getStatusCode());
            System.out.println("DEBUG: OAuth callback error - Response body: " + e.getResponseBodyAsString());
            System.out.println("DEBUG: OAuth callback error - Message: " + e.getMessage());
            
            // Parse Nylas error response if available
            String errorMessage = e.getMessage();
            String responseBody = e.getResponseBodyAsString();
            
            if (responseBody != null && !responseBody.isEmpty()) {
                errorMessage = responseBody;
                // Try to parse JSON if it's JSON
                if (responseBody.contains("\"error\"")) {
                    try {
                        // Extract error message from JSON response
                        if (responseBody.contains("\"message\"")) {
                            int messageStart = responseBody.indexOf("\"message\"") + 10;
                            int messageEnd = responseBody.indexOf("\"", messageStart + 1);
                            if (messageEnd > messageStart) {
                                errorMessage = responseBody.substring(messageStart, messageEnd);
                            }
                        }
                    } catch (Exception ex) {
                        // Keep original response body
                    }
                }
            }
            
            // Check for specific Nylas error codes
            if (responseBody != null && responseBody.contains("31004")) {
                error.put("message", "Gmail integration not found (Error 31004). The Gmail integration may not be enabled in your Nylas account, or the provider name may be incorrect. Please check your Nylas dashboard.");
                error.put("errorCode", "31004");
                error.put("rawResponse", responseBody);
            } else {
                error.put("message", errorMessage != null ? errorMessage : "Authentication failed. Please check your Nylas configuration.");
                if (responseBody != null) {
                    error.put("rawResponse", responseBody);
                }
            }
            
            return ResponseEntity.status(e.getStatusCode()).body(error);
        } catch (Exception e) {
            e.printStackTrace();
            Map<String, String> error = new HashMap<>();
            error.put("status", "error");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }
    
    @GetMapping("/grants")
    public ResponseEntity<Map<String, Object>> getGrants(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        // This endpoint would list all grants for the authenticated user
        // Implementation depends on your authentication setup
        return ResponseEntity.ok(new HashMap<>());
    }
}

