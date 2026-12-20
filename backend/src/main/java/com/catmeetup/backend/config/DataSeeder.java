package com.catmeetup.backend.config;

import com.catmeetup.backend.model.Decoration;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.repository.DecorationRepository;
import com.catmeetup.backend.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Automatski puni bazu pocetnim katalogom dekoracija (namjestaja za macku) i dvama demo korisnicima
 * pri prvom pokretanju aplikacije.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    @Value("${app.seed.demo-users:true}")
    private boolean seedDemoUsers;

    private final DecorationRepository decorationRepository;
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public DataSeeder(DecorationRepository decorationRepository, UserRepository userRepository) {
        this.decorationRepository = decorationRepository;
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        seedDecorations();
        if (seedDemoUsers) seedDemoUsers();
    }

    private void seedDecorations() {
        if (decorationRepository.count() > 0) {
            return;
        }

        List<Decoration> catalog =
                List.of(
                        new Decoration(
                                "MILK_BOWL",
                                "Zdjelica s mlijekom",
                                "Topla keramicka zdjelica za tvoju macku.",
                                "HRANA",
                                2,
                                "milk_bowl.png",
                                "FLOOR_LEFT"),
                        new Decoration(
                                "YARN_BALL",
                                "Klupko vune",
                                "Sareno klupko za bezbriznu igru nakon druzenja.",
                                "IGRACKA",
                                3,
                                "yarn_ball.png",
                                "FLOOR_RIGHT"),
                        new Decoration(
                                "SCRATCHING_POST",
                                "Grebalica",
                                "Visoka drvena grebalica za ostrenje kandzi.",
                                "NAMJESTAJ",
                                5,
                                "scratching_post.png",
                                "LEFT"),
                        new Decoration(
                                "COZY_BED",
                                "Mekani krevetic",
                                "Udoban jastuk za popodnevno drijemanje.",
                                "NAMJESTAJ",
                                6,
                                "cozy_bed.png",
                                "CENTER_BACK"),
                        new Decoration(
                                "POTTED_PLANT",
                                "Biljka u tegli",
                                "Zelena sobna biljka koja osvjezava prostor.",
                                "DEKOR",
                                4,
                                "potted_plant.png",
                                "RIGHT"),
                        new Decoration(
                                "PAW_RUG",
                                "Tepih sa sapicama",
                                "Mekani tepih ispod macke.",
                                "DEKOR",
                                4,
                                "paw_rug.png",
                                "FLOOR_CENTER"),
                        new Decoration(
                                "CAT_ARMCHAIR",
                                "Kraljevska fotelja",
                                "Plisana fotelja za najvecu uzivanciju.",
                                "NAMJESTAJ",
                                10,
                                "cat_armchair.png",
                                "RIGHT_BACK"),
                        new Decoration(
                                "WARM_LAMP",
                                "Podna lampa",
                                "Ugodno ambijentalno svjetlo za vecernju atmosferu.",
                                "DEKOR",
                                8,
                                "warm_lamp.png",
                                "WALL_LEFT"));

        decorationRepository.saveAll(catalog);
    }

    private void seedDemoUsers() {
        if (userRepository.count() > 0) {
            return;
        }

        User ana = new User("ana", "ana@example.com", passwordEncoder.encode("lozinka123"), "Mica");
        ana.setCookies(5);
        userRepository.save(ana);

        User marko =
                new User(
                        "marko", "marko@example.com", passwordEncoder.encode("lozinka123"), "Buco");
        marko.setCookies(3);
        userRepository.save(marko);
    }
}
