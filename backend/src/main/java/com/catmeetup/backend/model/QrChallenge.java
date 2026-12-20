package com.catmeetup.backend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "qr_challenges")
public class QrChallenge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String token;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "owner_user_id", nullable = false)
    private User ownerUser;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "scanner_user_id")
    private User scannerUser;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private QrChallengeStatus status = QrChallengeStatus.ACTIVE;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "confirm_expires_at")
    private LocalDateTime confirmExpiresAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "owner_points_awarded", nullable = false)
    private int ownerPointsAwarded = 0;

    @Column(name = "scanner_points_awarded", nullable = false)
    private int scannerPointsAwarded = 0;

    @Column(name = "result_message", length = 500)
    private String resultMessage;

    public QrChallenge() {
    }

    public QrChallenge(User ownerUser, int ttlSeconds) {
        this.token = UUID.randomUUID().toString();
        this.ownerUser = ownerUser;
        this.status = QrChallengeStatus.ACTIVE;
        this.createdAt = LocalDateTime.now();
        this.expiresAt = this.createdAt.plusSeconds(ttlSeconds);
    }

    public Long getId() { return id; }
    public String getToken() { return token; }
    public User getOwnerUser() { return ownerUser; }
    public User getScannerUser() { return scannerUser; }
    public void setScannerUser(User scannerUser) { this.scannerUser = scannerUser; }
    public QrChallengeStatus getStatus() { return status; }
    public void setStatus(QrChallengeStatus status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public LocalDateTime getConfirmExpiresAt() { return confirmExpiresAt; }
    public void setConfirmExpiresAt(LocalDateTime confirmExpiresAt) { this.confirmExpiresAt = confirmExpiresAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public int getOwnerPointsAwarded() { return ownerPointsAwarded; }
    public void setOwnerPointsAwarded(int ownerPointsAwarded) { this.ownerPointsAwarded = ownerPointsAwarded; }
    public int getScannerPointsAwarded() { return scannerPointsAwarded; }
    public void setScannerPointsAwarded(int scannerPointsAwarded) { this.scannerPointsAwarded = scannerPointsAwarded; }
    public String getResultMessage() { return resultMessage; }
    public void setResultMessage(String resultMessage) { this.resultMessage = resultMessage; }
}
