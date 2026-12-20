package com.catmeetup.backend.repository;

import com.catmeetup.backend.model.QrChallenge;
import com.catmeetup.backend.model.QrChallengeStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface QrChallengeRepository extends JpaRepository<QrChallenge, Long> {

    Optional<QrChallenge> findByToken(String token);

    Optional<QrChallenge> findByIdAndOwnerUserId(Long id, Long ownerUserId);

    Optional<QrChallenge> findFirstByOwnerUserIdAndStatusAndExpiresAtAfterOrderByCreatedAtDesc(
            Long ownerUserId, QrChallengeStatus status, LocalDateTime threshold);

    List<QrChallenge> findByOwnerUserIdAndStatus(Long ownerUserId, QrChallengeStatus status);

    List<QrChallenge> findByOwnerUserIdAndStatusOrderByCreatedAtDesc(
            Long ownerUserId, QrChallengeStatus status);
}
