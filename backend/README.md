# Cat Meetup Backend (Spring Boot 3 + Java 17)

Backend servis za low-pressure aplikaciju koja potice druzenja uzivo putem virtualnog ljubimca (macke), QR koda i sustava kolacica/dekoracija.

## Pokretanje u 3 koraka
1. Otvori mapu `backend` u IntelliJ IDEA (ili VS Code s Java Extension Pack).
2. Pricekaj da Maven preuzme ovisnosti iz `pom.xml`.
3. Pokreni klasu `CatMeetupBackendApplication` (ili u terminalu: `mvn spring-boot:run`).

Server se pokrece na: `http://localhost:8080`
H2 web konzola baze podataka: `http://localhost:8080/h2-console`
- JDBC URL: `jdbc:h2:file:./data/catmeetupdb`
- User: `sa`
- Password: *(prazno)*

## Demo racuni (kreiraju se automatski)
- `ana` / `lozinka123` (macka: Mica, 5 kolacica)
- `marko` / `lozinka123` (macka: Buco, 3 kolacica)
