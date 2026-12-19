package com.catmeetup.backend.service;

import com.catmeetup.backend.dto.DecorationItemResponse;
import com.catmeetup.backend.dto.PurchaseResponse;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.model.*;
import com.catmeetup.backend.repository.DecorationRepository;
import com.catmeetup.backend.repository.NotificationRepository;
import com.catmeetup.backend.repository.UserDecorationRepository;
import com.catmeetup.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ShopService {

    private final DecorationRepository decorationRepository;
    private final UserDecorationRepository userDecorationRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;

    public ShopService(DecorationRepository decorationRepository,
                       UserDecorationRepository userDecorationRepository,
                       UserRepository userRepository,
                       NotificationRepository notificationRepository) {
        this.decorationRepository = decorationRepository;
        this.userDecorationRepository = userDecorationRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
    }

    public List<DecorationItemResponse> getCatalog(User userOrNull) {
        List<Decoration> all = decorationRepository.findAllByOrderByPriceCookiesAsc();

        Map<Long, UserDecoration> ownedMap = (userOrNull == null)
                ? Map.of()
                : userDecorationRepository.findByUserId(userOrNull.getId()).stream()
                        .collect(Collectors.toMap(ud -> ud.getDecoration().getId(), Function.identity()));

        return all.stream()
                .map(d -> {
                    UserDecoration ud = ownedMap.get(d.getId());
                    boolean owned = (ud != null);
                    boolean equipped = owned && ud.isEquipped();
                    return new DecorationItemResponse(
                            d.getId(), d.getCode(), d.getName(), d.getDescription(),
                            d.getCategory(), d.getPriceCookies(), d.getImageKey(),
                            d.getSlotPosition(), owned, equipped
                    );
                })
                .toList();
    }

    public List<DecorationItemResponse> getOwnedDecorations(User user) {
        return userDecorationRepository.findByUserId(user.getId()).stream()
                .map(ud -> {
                    Decoration d = ud.getDecoration();
                    return new DecorationItemResponse(
                            d.getId(), d.getCode(), d.getName(), d.getDescription(),
                            d.getCategory(), d.getPriceCookies(), d.getImageKey(),
                            d.getSlotPosition(), true, ud.isEquipped()
                    );
                })
                .toList();
    }

    @Transactional
    public PurchaseResponse buyDecoration(User user, Long decorationId) {
        Decoration decoration = decorationRepository.findById(decorationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Dekoracija nije pronadjena."));

        if (userDecorationRepository.existsByUserIdAndDecorationId(user.getId(), decorationId)) {
            throw new ApiException(HttpStatus.CONFLICT, "Vec posjedujes dekoraciju: " + decoration.getName());
        }

        if (user.getCookies() < decoration.getPriceCookies()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Nemas dovoljno kolacica! Potrebno: " + decoration.getPriceCookies()
                            + ", trenutno imas: " + user.getCookies() + ".");
        }

        user.spendCookies(decoration.getPriceCookies());
        userRepository.save(user);

        UserDecoration saved = userDecorationRepository.save(new UserDecoration(user, decoration));

        String msg = "Kupio si dekoraciju '" + decoration.getName() + "' za "
                + decoration.getPriceCookies() + " kolacica i postavio je uz svoju macku!";

        notificationRepository.save(new Notification(
                user, NotificationType.PURCHASE, msg, -decoration.getPriceCookies()
        ));

        DecorationItemResponse itemDto = new DecorationItemResponse(
                decoration.getId(), decoration.getCode(), decoration.getName(),
                decoration.getDescription(), decoration.getCategory(),
                decoration.getPriceCookies(), decoration.getImageKey(),
                decoration.getSlotPosition(), true, saved.isEquipped()
        );

        return new PurchaseResponse(msg, user.getCookies(), itemDto);
    }

    @Transactional
    public DecorationItemResponse toggleEquip(User user, Long decorationId) {
        UserDecoration ud = userDecorationRepository.findByUserIdAndDecorationId(user.getId(), decorationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "Ne posjedujes tu dekoraciju. Prvo je kupi u trgovini."));

        ud.setEquipped(!ud.isEquipped());
        userDecorationRepository.save(ud);

        Decoration d = ud.getDecoration();
        return new DecorationItemResponse(
                d.getId(), d.getCode(), d.getName(), d.getDescription(),
                d.getCategory(), d.getPriceCookies(), d.getImageKey(),
                d.getSlotPosition(), true, ud.isEquipped()
        );
    }
}
