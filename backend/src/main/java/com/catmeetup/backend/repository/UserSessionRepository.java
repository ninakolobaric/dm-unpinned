package com.catmeetup.backend.repository;

import com.catmeetup.backend.model.UserSession;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserSessionRepository extends JpaRepository<UserSession, Long> {
    Optional<UserSession> findByToken(String token);

    void deleteByUserId(Long userId);

    void deleteByToken(String token);
}
