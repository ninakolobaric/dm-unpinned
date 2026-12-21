package com.catmeetup.backend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(nullable = false, unique = true, length = 120)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "pet_name", nullable = false, length = 50)
    private String petName = "Mica";

    @Column(nullable = false)
    private int cookies = 0;

    @Column(name = "qr_code_token", nullable = false, unique = true, length = 64)
    private String qrCodeToken;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "google_subject", unique = true)
    private String googleSubject;

    @Column(
            name = "local_password_enabled",
            nullable = false,
            columnDefinition = "boolean default true")
    private boolean localPasswordEnabled = true;

    public String getGoogleSubject() {
        return googleSubject;
    }

    public void setGoogleSubject(String subject) {
        this.googleSubject = subject;
    }

    public boolean isLocalPasswordEnabled() {
        return localPasswordEnabled;
    }

    public void setLocalPasswordEnabled(boolean enabled) {
        this.localPasswordEnabled = enabled;
    }

    public User() {}

    public User(String username, String email, String passwordHash, String petName) {
        this.username = username;
        this.email = email;
        this.passwordHash = passwordHash;
        this.petName = (petName == null || petName.isBlank()) ? "Mica" : petName.trim();
        this.cookies = 0;
        this.qrCodeToken = UUID.randomUUID().toString();
        this.createdAt = LocalDateTime.now();
    }

    @PrePersist
    public void prePersist() {
        if (this.qrCodeToken == null) {
            this.qrCodeToken = UUID.randomUUID().toString();
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }

    public void addCookies(int amount) {
        this.cookies += amount;
    }

    public void spendCookies(int amount) {
        this.cookies -= amount;
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getPetName() {
        return petName;
    }

    public void setPetName(String petName) {
        this.petName = petName;
    }

    public int getCookies() {
        return cookies;
    }

    public void setCookies(int cookies) {
        this.cookies = cookies;
    }

    public String getQrCodeToken() {
        return qrCodeToken;
    }

    public void setQrCodeToken(String qrCodeToken) {
        this.qrCodeToken = qrCodeToken;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
