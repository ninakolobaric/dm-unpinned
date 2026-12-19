package com.catmeetup.backend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "user_decorations",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "decoration_id"})
)
public class UserDecoration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "decoration_id", nullable = false)
    private Decoration decoration;

    @Column(nullable = false)
    private boolean equipped = true;

    @Column(name = "purchased_at", nullable = false)
    private LocalDateTime purchasedAt;

    public UserDecoration() {
    }

    public UserDecoration(User user, Decoration decoration) {
        this.user = user;
        this.decoration = decoration;
        this.equipped = true;
        this.purchasedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Decoration getDecoration() { return decoration; }
    public boolean isEquipped() { return equipped; }
    public void setEquipped(boolean equipped) { this.equipped = equipped; }
    public LocalDateTime getPurchasedAt() { return purchasedAt; }
}
