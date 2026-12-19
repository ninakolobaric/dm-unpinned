package com.catmeetup.backend.repository;

import com.catmeetup.backend.model.UserDecoration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserDecorationRepository extends JpaRepository<UserDecoration, Long> {
    List<UserDecoration> findByUserId(Long userId);
    List<UserDecoration> findByUserIdAndEquippedTrue(Long userId);
    Optional<UserDecoration> findByUserIdAndDecorationId(Long userId, Long decorationId);
    boolean existsByUserIdAndDecorationId(Long userId, Long decorationId);
}
