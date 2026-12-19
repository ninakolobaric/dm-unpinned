package com.catmeetup.backend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "scan_logs")
public class ScanLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "owner_user_id", nullable = false)
    private User ownerUser;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "scanner_user_id")
    private User scannerUser;

    @Column(name = "guest_fingerprint", length = 128)
    private String guestFingerprint;

    @Enumerated(EnumType.STRING)
    @Column(name = "scan_type", nullable = false, length = 30)
    private ScanType scanType;

    @Column(name = "owner_points_awarded", nullable = false)
    private int ownerPointsAwarded;

    @Column(name = "scanner_points_awarded", nullable = false)
    private int scannerPointsAwarded;

    @Column(name = "scanned_at", nullable = false)
    private LocalDateTime scannedAt;

    public ScanLog() {
    }

    public ScanLog(User ownerUser, User scannerUser, String guestFingerprint,
                   ScanType scanType, int ownerPointsAwarded, int scannerPointsAwarded) {
        this.ownerUser = ownerUser;
        this.scannerUser = scannerUser;
        this.guestFingerprint = guestFingerprint;
        this.scanType = scanType;
        this.ownerPointsAwarded = ownerPointsAwarded;
        this.scannerPointsAwarded = scannerPointsAwarded;
        this.scannedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public User getOwnerUser() { return ownerUser; }
    public User getScannerUser() { return scannerUser; }
    public String getGuestFingerprint() { return guestFingerprint; }
    public ScanType getScanType() { return scanType; }
    public int getOwnerPointsAwarded() { return ownerPointsAwarded; }
    public int getScannerPointsAwarded() { return scannerPointsAwarded; }
    public LocalDateTime getScannedAt() { return scannedAt; }
}
