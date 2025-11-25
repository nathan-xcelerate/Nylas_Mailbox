package com.emailclient.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.ArrayList;
import java.util.List;

public class EmailJobAssociations {
    @JsonProperty("associations")
    private List<EmailJobAssociation> associations;
    
    public EmailJobAssociations() {
        this.associations = new ArrayList<>();
    }
    
    public EmailJobAssociations(List<EmailJobAssociation> associations) {
        this.associations = associations != null ? associations : new ArrayList<>();
    }
    
    public List<EmailJobAssociation> getAssociations() {
        return associations;
    }
    
    public void setAssociations(List<EmailJobAssociation> associations) {
        this.associations = associations != null ? associations : new ArrayList<>();
    }
}

