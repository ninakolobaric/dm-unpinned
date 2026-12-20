package com.catmeetup.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "decorations")
public class Decoration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 255)
    private String description;

    @Column(nullable = false, length = 50)
    private String category;

    @Column(name = "price_cookies", nullable = false)
    private int priceCookies;

    @Column(name = "image_key", nullable = false, length = 100)
    private String imageKey;

    @Column(name = "slot_position", nullable = false, length = 50)
    private String slotPosition;

    public Decoration() {
    }

    public Decoration(String code, String name, String description, String category,
                      int priceCookies, String imageKey, String slotPosition) {
        this.code = code;
        this.name = name;
        this.description = description;
        this.category = category;
        this.priceCookies = priceCookies;
        this.imageKey = imageKey;
        this.slotPosition = slotPosition;
    }

    public void updateText(String name, String description) {
        this.name = name;
        this.description = description;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getCategory() { return category; }
    public int getPriceCookies() { return priceCookies; }
    public String getImageKey() { return imageKey; }
    public String getSlotPosition() { return slotPosition; }
}
