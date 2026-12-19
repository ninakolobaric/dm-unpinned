package com.catmeetup.backend.repository;

import com.catmeetup.backend.model.Decoration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DecorationRepository extends JpaRepository<Decoration, Long> {
    List<Decoration> findAllByOrderByPriceCookiesAsc();
}
