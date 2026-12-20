package com.catmeetup.backend.repository;

import com.catmeetup.backend.model.ScanLog;
import com.catmeetup.backend.model.ScanType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ScanLogRepository extends JpaRepository<ScanLog, Long> {

    @Query("SELECT COUNT(s) > 0 FROM ScanLog s "
         + "WHERE s.scanType = com.catmeetup.backend.model.ScanType.REGISTERED_1ON1 "
         + "AND s.scannedAt > :since "
         + "AND ((s.ownerUser.id = :userA AND s.scannerUser.id = :userB) "
         + "OR (s.ownerUser.id = :userB AND s.scannerUser.id = :userA))")
    boolean existsRecentPairScan(@Param("userA") Long userA,
                                 @Param("userB") Long userB,
                                 @Param("since") LocalDateTime since);

    boolean existsByOwnerUserIdAndGuestFingerprintAndScannedAtAfter(
            Long ownerUserId, String guestFingerprint, LocalDateTime since);

    long countByOwnerUserIdAndScanTypeAndScannedAtAfter(
            Long ownerUserId, ScanType scanType, LocalDateTime since);

    List<ScanLog> findTop20ByOwnerUserIdOrScannerUserIdOrderByScannedAtDesc(
            Long ownerUserId, Long scannerUserId);

    void deleteByOwnerUserId(Long ownerUserId);

    /** Susret ostaje prijatelju u povijesti, ali bez veze na obrisani racun. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE ScanLog s SET s.scannerUser = null WHERE s.scannerUser.id = :userId")
    void anonymizeScanner(@Param("userId") Long userId);
}
