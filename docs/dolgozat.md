# FieldVision — Diplomadolgozat

> **Szerkesztői megjegyzés.** A jelen dokumentum a `FieldVision` projekt
> magyar nyelvű, diplomadolgozat-szerű leírása. A fejezetszerkezet a
> klasszikus magyar műszaki diplomadolgozat-konvenciót követi
> (Bevezetés → Háttér → Célkitűzések → Technológiák → Rendszertervezés
> → Megvalósítás → Folyamatok → Eredmények → Összefoglalás →
> Hivatkozások → Mellékletek), mert a referenciaként kapott
> `Fülöp_Bernadett_Timea_Diplomadolgozat_2025.pdf` szövegét a
> generáláshoz használt környezetben nem lehetett kiolvasni (a
> `poppler-utils` csomag telepítése nem volt engedélyezett). Ha a
> fejezetszerkezetet pontosan a referenciadolgozathoz szeretnéd
> igazítani, telepítsd a `poppler`-t a `brew install poppler` paranccsal,
> és kérd újra a generálást.
>
> A diagramok **draw.io / diagrams.net** formátumban élnek a
> `docs/diagrams/` mappában, és bármelyik draw.io-kompatibilis
> szerkesztővel megnyithatók, szerkeszthetők. A három fő ábra:
>
> | Ábra | Fájl |
> |------|------|
> | Use Case diagram | `docs/diagrams/use-case.drawio` |
> | Adatbázis (ERD) | `docs/diagrams/database-erd.drawio` |
> | Rendszerarchitektúra | `docs/diagrams/system-architecture.drawio` |
>
> A draw.io-fájlokat LaTeX-be exportálva (Fájl → Export As → SVG / PDF /
> PNG) `\includegraphics{}`-szel illeszthetők be a dolgozatba. Pandoc-
> konverzió a Markdown-szövegre: `pandoc docs/dolgozat.md -o dolgozat.tex`.

---

## Címlap

> *(A diplomadolgozat címlapját az intézményi sablon szerint kell
> kitölteni. Az alábbi mezők kerüljenek a címlapra:)*

- **Egyetem / Kar / Szak:** *(kitöltendő)*
- **Diplomadolgozat címe:** **FieldVision — Romániai kataszteri adatok
  digitalizálása és gazdálkodás-támogató webes rendszer**
- **Szerző:** *(kitöltendő)*
- **Témavezető:** *(kitöltendő)*
- **Konzulens:** *(kitöltendő)*
- **Év:** 2026

---

## Absztrakt

A `FieldVision` egy romániai magyar gazdák számára készült
webalkalmazás, amely a román kataszteri kivonatokban
(`Carte Funciară`, *Lungime segmente* táblák) szereplő, Stereo 70
(EPSG:3844) vetületi rendszerben megadott parcellakoordinátákat olvas
ki dokumentumfotókról, vetületi transzformációval WGS84-re alakítja,
és Leaflet-térképen jeleníti meg. A rendszer ezen felül a gazdálkodás
napi adminisztrációját is támogatja: területek, gépek, műveletek és
munkások kezelését, képes dokumentumfeltöltést és többszintű
OCR-pipeline-t kínál (Gemini → Ollama → kliensoldali Tesseract).

A háromrétegű architektúra egy NestJS alapú TypeScript háttéralkalmazásból,
egy SvelteKit alapú statikus SPA-ból és egy PostgreSQL adatbázisból áll,
Docker-konténerekben futtatva. Az autentikációt JSON Web Token (JWT) és
bcrypt-tel hash-elt jelszók biztosítják; a többbérlős
(multi-tenant) adatszétválasztást az `ownerId` mező és az
`effectiveOwnerId()` segédfüggvény. A felhasználói felület magyar
nyelvű; a román kataszteri specifikus szövegrészek a saját nyelvükön
szerepelnek.

**Kulcsszavak:** Carte Funciară, Stereo 70, EPSG:3844, vetületi
transzformáció, NestJS, SvelteKit, Leaflet, OCR, Tesseract, Gemini,
PostgreSQL, JWT, multi-tenant.

---

## Tartalomjegyzék

1. [Bevezetés](#1-bevezetés)
2. [Projekt áttekintése](#2-projekt-áttekintése)
3. [Rendszerfunkciók](#3-rendszerfunkciók)
4. [Felhasznált technológiák](#4-felhasznált-technológiák)
5. [Architektúra és tervezési döntések](#5-architektúra-és-tervezési-döntések)
6. [Adatbázis-struktúra](#6-adatbázis-struktúra)
7. [Folyamatok és komponensek közötti interakciók](#7-folyamatok-és-komponensek-közötti-interakciók)
8. [Megvalósítás részletei](#8-megvalósítás-részletei)
9. [Tesztelés](#9-tesztelés)
10. [Eredmények](#10-eredmények)
11. [Jövőbeli fejlesztési lehetőségek](#11-jövőbeli-fejlesztési-lehetőségek)
12. [Összefoglalás](#12-összefoglalás)
13. [Hivatkozások](#13-hivatkozások)
14. [Mellékletek](#14-mellékletek)

---

## 1. Bevezetés

### 1.1 Problémafelvetés

Romániában a földhivatali nyilvántartás (`Cartea funciară`) digitális
formában is elérhető PDF-kivonatokon keresztül, ám az ingatlanok
geometriáját nem GeoJSON vagy hasonló gépileg feldolgozható alakban
tartalmazza, hanem egy úgynevezett *Lungime segmente* táblázatban.
Ez a táblázat a parcella sokszögvonalának pontjait soronként adja
meg, **Stereo 70 (EPSG:3844)** lokális román vetületi rendszerben,
méterben kifejezve, és romániai/európai számformátumot használ
(pl. `431.548,951`, ahol a pont az ezres elválasztó és a vessző a
tizedesjel).

A gazdaságot vezető magyarajkú gazdák ezeket a kivonatokat
jellemzően nyomtatott formában kapják meg, és a térinformatikai
gondolkodás (térképvetületek, WGS84) nem része a mindennapi
munkájuknak. Egy mezőgazdasági SaaS-eszköz akkor használható, ha:

- a fotózott kivonatból automatikusan kiolvassa a parcella
  koordinátáit,
- elvégzi a Stereo 70 → WGS84 transzformációt,
- a területet térképen megjeleníti,
- a területhez név, növény-, méret-, státusz- és előzményadatokat
  lehet rögzíteni,
- ehhez a területhez gépeket, munkákat és munkásokat lehet
  hozzárendelni,
- a folyamat magyar nyelvű felületen, mobilbarát módon,
  korlátozott internetkapcsolat mellett is működik.

### 1.2 A dolgozat felépítése

A 2. fejezet a projekt áttekintését adja, beleértve a célközönséget
és a fő funkciókat. A 3. fejezet részletesen ismerteti a
rendszerfunkciókat use-case szinten. A 4. fejezet a felhasznált
technológiák listája verziókkal. Az 5. fejezet az architekturális
döntéseket és a magas-szintű rendszerábrát mutatja be. A 6. fejezet
az adatbázis-sémát részletezi az ERD-diagrammal együtt. A 7. fejezet
a legfontosabb folyamatokat és komponens-interakciókat írja le
sequence-szerű módon. A 8. fejezet a megvalósítás részleteit
(backend, frontend, koordináta-transzformáció, OCR), a 9. a tesztelési
stratégiát, a 10. az elért eredményeket, a 11. a továbbfejlesztési
lehetőségeket foglalja össze. A 12. fejezet záró gondolatokkal, a
13. fejezet hivatkozásokkal, a 14. fejezet mellékletekkel zárul.

---

## 2. Projekt áttekintése

### 2.1 Mit csinál a rendszer

A `FieldVision` egy klasszikus háromrétegű webalkalmazás:

- **Adatréteg:** PostgreSQL 16 adatbázis a NestJS API `TypeORM`
  rétegén keresztül elérve.
- **Üzleti logika réteg:** NestJS 10 alapú API JSON Web Token (JWT)
  autentikációval, modulokra bontott domain logikával (területek,
  gépek, műveletek, munkások, értesítések, típuskezelés stb.).
- **Megjelenítési réteg:** SvelteKit 2 / Svelte 5 alapú,
  statikusan build-elt egyoldalas alkalmazás (SPA), `nginx` által
  kiszolgálva. A térkép Leaflet könyvtárral, a koordináta-
  transzformáció `proj4` segítségével történik, mind a szerveren,
  mind a kliensen.

A dokumentumfeldolgozás háromszintű OCR-pipeline-ban valósul meg:
ha elérhető a Google Gemini, az fut először (szerveroldalon); ha
nem, a helyben futtatott Ollama-kompatibilis vizuális modell veszi
át; ha egyik sem, a kliens böngészőjében futó **Tesseract.js**
szolgáltatja a fallbacket.

### 2.2 Célközönség

| Felhasználói szegmens | Jellemzők | Eszköze |
|-----------------------|-----------|---------|
| Gazdaság-tulajdonos (Anna) | magyar anyanyelvű, román kataszteri kivonatokkal dolgozik | laptop + okostelefon (fotózáshoz) |
| Munkás (Béla) | a tulajdonos beosztottja, kiosztott feladatokat hajt végre | jellemzően okostelefon |
| Fenntartó (Csaba) | technikai szerep (pl. gépszerviz), korlátozott jogosultsággal | okostelefon |

### 2.3 Hatókör

| Hatókörben | Hatókörön kívül |
|------------|-----------------|
| Kataszteri kivonat fotók (JPEG/PNG) OCR-feldolgozása | ANCPI-rendszerbe való közvetlen csatlakozás |
| Stereo 70 → WGS84 vetületi transzformáció | EOV (HD72), UTM és egyéb vetületi rendszerek |
| Mező-, gép-, művelet-, munkás-kezelés | Saját időjárás-modell (csak proxy) |
| Több-bérlős (multi-tenant) adatszétválasztás | Több szervezet közötti adat-megosztás |
| Magyar UI | Többnyelvűsítés (i18n) |
| Docker-alapú telepítés | Kubernetes / felhő-specifikus deploy |
| JWT alapú autentikáció | OAuth / SSO / közösségi belépés |
| In-app értesítés | E-mail és push notifikáció |

---

## 3. Rendszerfunkciók

A részletes use-case-diagramot a [`docs/diagrams/use-case.drawio`](./diagrams/use-case.drawio)
fájl tartalmazza. Az alábbi listák szerepkörönként foglalják össze a
támogatott funkciókat.

### 3.1 Autentikáció (minden felhasználó)

- Regisztráció e-mail/jelszó alapján, szerepkör (tulajdonos, munkás,
  fenntartó) megadásával.
- Bejelentkezés meglévő fiókkal, JWT-token visszakapásával.
- Profil szerkesztése: név, helyiségnév, helységkoordináták.
- Munkás esetén: e-mail-meghívó elfogadása a tulajdonos csapatába
  való csatlakozáshoz.

### 3.2 Tulajdonosi funkciók

#### Területek

- Új terület rögzítése a **háromlépéses varázsló**-ban:
  1. forrás kiválasztása — fotófeltöltés OCR-rel, kézi
     koordinátabevitel vagy térképi rajzolás;
  2. szegmenstábla (Lungime segmente) szerkesztése, validációja;
  3. metaadatok (név, növénykulcs, méret, gazdaság, státusz)
     megadása és mentés.
- Területek listázása táblázatos formában és térképen.
- Egy terület részleteinek megtekintése (geometria, növénytörténet,
  metaadatok).
- Növénytörténet rögzítése egy terület életének évei alatt.
- Terület törlése.

#### Gépek (Géppark)

- Új gép rögzítése: név, státusz, specifikáció, érték.
- Kép feltöltése, cseréje, törlése (max. 8 MB, JPEG/PNG/WebP/GIF).
- Gép szerkesztése (státuszváltozás, megjegyzés, hozzárendelés
  területhez).
- Üzemóra-napló rögzítése napi szinten.
- Gép törlése.

#### Műveletek

- Új művelet (vetés, trágyázás, öntözés stb.) ütemezése: cím, típus,
  terület, dátumtartomány, prioritás.
- Kiosztás munkáshoz; automatikus in-app értesítés.
- Művelet listázása naptári vagy lista nézetben.

#### Munkások

- Meghívó küldése e-mail-cím alapján.
- Aktív munkások listázása.
- Munkás eltávolítása (kapcsolat felbontása, nem fióktörlés).
- Függőben lévő meghívó visszavonása.

#### Típusok (`/tipusok`)

- Saját növénytípus létrehozása (kulcs, címke, szín).
- Saját művelettípus létrehozása.
- Beépített kulcsok (`wheat`, `corn`, `sowing` stb.) nem írhatók
  felül.
- Egyedi típus átnevezése, törlése. A korábbi területeken / műveleteken
  a denormalizált címke megőrződik.

### 3.3 Munkás / fenntartó funkciók

- A tulajdonos területeinek és gépeinek megtekintése (csak olvasás).
- Saját kiosztott műveletek listázása.
- Saját műveleten státuszmegjegyzés frissítése (`statusNote`).
- Értesítések olvasottnak jelölése.

### 3.4 Univerzális funkciók

- Áttekintő (Dashboard): statisztikák, friss aktivitás, időjárás.
- Térkép (`/map`): a látható területek áttekintése, növényszín-
  kódolással.
- Aktivitásnapló: minden lényeges domain-esemény (új terület, új
  művelet, gépképkép-csere stb.).

---

## 4. Felhasznált technológiák

### 4.1 Backend (NestJS, TypeScript)

| Réteg | Csomag | Verzió | Szerep |
|-------|--------|--------|--------|
| Keretrendszer | `@nestjs/common`, `@nestjs/core` | `^10.0.0` | DI-konténer, modul-alapú architektúra |
| HTTP-réteg | `@nestjs/platform-express` | `^10.0.0` | Express illesztés, statikus fájlszolgáltatás |
| Konfiguráció | `@nestjs/config` | `^4.0.4` | Környezeti változók kezelése |
| ORM | `@nestjs/typeorm` + `typeorm` | `^11.0.1` / `^0.3.28` | Entity-mappelés, repository-minta |
| Adatbázis-driver | `pg` | `^8.20.0` | PostgreSQL kapcsolat |
| Autentikáció | `@nestjs/jwt`, `bcryptjs` | `^11.0.2` / `^3.0.3` | JWT, jelszóhash |
| Validáció | `class-validator`, `class-transformer` | `^0.15.1` / `^0.5.1` | DTO-validáció |
| Koordináta-transzformáció | `proj4` | `^2.20.8` | EPSG:3844 ↔ EPSG:4326 |
| Generatív AI | `@google/generative-ai` | `^0.21.0` | Gemini SDK az OCR-hez |
| Aszinkron alap | `rxjs` | `^7.8.1` | NestJS belső használat |

### 4.2 Frontend (SvelteKit, TypeScript)

| Réteg | Csomag | Verzió | Szerep |
|-------|--------|--------|--------|
| Keretrendszer | `@sveltejs/kit`, `svelte` | `^2.58.0` / `^5.55.1` | Fájl-router, runes |
| Statikus adapter | `@sveltejs/adapter-static` | `^3.0.10` | Statikus SPA-build |
| Build | `vite`, `@sveltejs/vite-plugin-svelte` | `^8.0.4` / `^7.0.0` | Dev-szerver, build |
| Típusellenőrzés | `typescript`, `svelte-check` | `~6.0.2` / `^4.4.6` | TS-tsc + Svelte-szintaxis |
| Térkép | `leaflet`, `@types/leaflet` | `^1.9.4` / `^1.9.21` | Csempe-alapú térkép |
| Koordináta-transzformáció | `proj4` | `^2.20.8` | Azonos a backenddel |
| Optikai felismerés | `tesseract.js` | `^5.1.1` | Böngészős OCR fallback |
| GeoJSON | `@types/geojson` | `^7946.0.16` | TypeScript-segéd |

### 4.3 Infrastruktúra

- **Adatbázis:** `postgres:16-alpine` (Docker), `fieldvision_pg` named
  volume.
- **API futtatókörnyezet:** `node:22-alpine` (Docker, többfázisú build).
- **Frontend kiszolgálás:** `nginx:1.27-alpine` (Docker), a Vite-build
  kimenetét szolgálja a 8080-as porton.
- **Feltöltött fájlok:** `fieldvision_uploads` named volume,
  `/app/uploads`-ra csatolva.
- **Külső szolgáltatások:** Google Gemini (HTTPS), Ollama (HTTP),
  OpenStreetMap-csempék + Nominatim.

---

## 5. Architektúra és tervezési döntések

A teljes rendszerarchitektúrát a [`docs/diagrams/system-architecture.drawio`](./diagrams/system-architecture.drawio)
fájl ábrázolja. Ez a fejezet a rajzon szereplő rétegeket és az
őket összekötő döntéseket részletezi.

### 5.1 Rétegek

- **Böngésző (kliens):** a Vite által build-elt SvelteKit SPA fut.
  A Leaflet a térképet, a Tesseract.js a kliens-oldali OCR-t, a
  `proj4` a vetületi transzformációt biztosítja.
- **nginx (statikus kiszolgáló):** a `:8080` porton a build-elt
  HTML/JS/CSS fájlokat szolgálja. Tervezési döntés: a SPA nem
  igényel SSR-t (statikus host elég).
- **NestJS API:** a `:3000` porton hallgat. Globális
  `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`)
  minden DTO-t letakarít; a `JwtAuthGuard` minden védett végpontot
  védi.
- **PostgreSQL 16:** 13 entitást tárol; minden domain-entitáson
  indexelt `ownerId` oszlop a több-bérlős scope-hoz.
- **`fieldvision_uploads` volume:** a feltöltött gépképek életterét
  biztosítja; az API `useStaticAssets`-en keresztül szolgálja
  `/uploads/*` útvonalon.

### 5.2 Külső szolgáltatások

| Szolgáltatás | Szerep | Visszaesés |
|--------------|--------|------------|
| Google Gemini 1.5 Flash | Elsődleges OCR | Ollama |
| Ollama (`llava:7b`) | Másodlagos OCR (lokális) | Kliens Tesseract |
| Tesseract.js | Tartalék OCR (kliens) | Kézi szerkesztés |
| OpenStreetMap | Csempék + Nominatim | — (egyetlen forrás) |

### 5.3 Fő tervezési döntések

1. **Több-bérlősség egy helper függvénnyel.** Az `effectiveOwnerId()`
   (`apps/api/src/auth/scope.ts`) egyetlen 8 soros logikával
   biztosítja, hogy minden tulajdonos és a hozzá tartozó munkások
   csak a saját adathalmazukat lássák.
2. **Vetületi konstans szinkron.** A `proj4` definíciós sztring
   karakterhűen azonos szerveren és kliensen; ez a duplikáció
   szándékos, így a kliens előre tudja ellenőrizni a koordináta-
   érvényességi ablakot.
3. **Statikus SPA + külön API.** Egyszerűbb deploy, jobban
   skálázható, és a SPA független az API futási állapotától.
4. **Három-szintű OCR fallback.** Gemini → Ollama → kliens
   Tesseract; soha nem áll meg a folyamat OCR-szolgáltatás
   kiesése miatt.
5. **TypeORM `synchronize: true` fejlesztésben.** Gyorsabb
   iteráció; élesüzemre `migration:create` ajánlott (lásd a 11.
   fejezetben).
6. **Magyar UI, angol kódkomment.** A CLAUDE.md projektszabály
   rögzíti: UI-stringek (`Géppark`, `Új gép`,
   `Nincs ilyen gép`) magyarul; kódkomment angolul, csak nem-
   triviális *miért*-tel.

---

## 6. Adatbázis-struktúra

A részletes ER-diagramot a [`docs/diagrams/database-erd.drawio`](./diagrams/database-erd.drawio)
fájl tartalmazza. Az alábbi alfejezet a 13 entitás szerepét és a
kulcsfontosságú kapcsolatokat foglalja össze.

### 6.1 Entitások

| Entitás | Tábla | Szerep |
|---------|-------|--------|
| `User` | `users` | Felhasználói fiók (tulajdonos / munkás / fenntartó). |
| `WorkerInvite` | `worker_invites` | Tulajdonos által kiküldött meghívók. |
| `Field` | `field` | Nevesített terület metaadatokkal. |
| `FieldHistoryEntry` | `field_history` | Egy terület évenkénti növénytörténete. |
| `FieldInputStereo70` | `field_input_stereo70` | Bemeneti, Stereo 70 vetületi geometria (`[E,N][][]` gyűrűk). |
| `FieldGeometryWgs84` | `field_geometry_wgs84` | Reprojektált, WGS84 GeoJSON geometria. |
| `Equipment` | `equipment` | Gép / eszköz. |
| `EquipmentUtilization` | `equipment_utilization` | Napi üzemóra-bejegyzés. |
| `Operation` | `operation` | Szezonális művelet (vetés, aratás stb.). |
| `Activity` | `activity` | Aktivitásnapló-bejegyzés. |
| `Notification` | `notification` | In-app értesítés a felhasználónak. |
| `CropType` | `crop_type` | Egyedi növénytípus (`(ownerId, key)` egyedi). |
| `OperationType` | `operation_type` | Egyedi művelettípus (`(ownerId, key)` egyedi). |

### 6.2 Kulcsfontosságú kapcsolatok

- **`User ⇄ User` (self-ref):** a `User.ownerId` self-referencia
  köti a munkást/fenntartót a tulajdonosához. Tulajdonosnál az
  `ownerId` mező `null`.
- **`Field ↔ FieldInputStereo70` (1:1):** opcionális; egy terület
  rendelkezhet geometriával vagy lehet csak adminisztratív bejegyzés.
- **`FieldInputStereo70 ↔ FieldGeometryWgs84` (1:1, CASCADE):** a
  vetületi transzformáció eredménye külön táblába kerül, így egy
  *újraprojektálás* (más PROJ-verzió, javítás) nem írja felül a
  forrást.
- **`Operation → User`:** két FK — `assigneeId` (kinek van kiosztva)
  és `assignedById` (ki osztotta ki). Auditálható audit nyomvonalat
  ad.
- **`(ownerId, key)` egyedi index:** a `CropType` és `OperationType`
  táblákon. Két különböző tulajdonos használhatja ugyanazt a
  kulcsot, de egy tulajdonoson belül a kulcsok egyediek.
- **`ownerId` indexelt minden domain-entitáson:** a tenant-scoped
  lekérdezések O(log n) komplexitásban.

### 6.3 Vetületi és számkonvenciók

A `FieldInputStereo70.geometryJson` formátuma `[E, N][][]`: külső
tömb a *gyűrűk* listája, belső tömb egy gyűrű `[E, N]` méterpárjai
Stereo 70-ben. A `parseStereoNumber()` segédfüggvény az alábbi
formátumokat ismeri fel és normalizálja:

| Bemenet | Eredmény | Megjegyzés |
|---------|----------|------------|
| `431.548,951` | `431548.951` | Európai: pont = ezres, vessző = tizedes |
| `431548.951` | `431548.951` | Amerikai: pont = tizedes |
| `431,548,951` | `431548.951` | OCR-elszenvedte: minden vessző |
| `431532226` (9 jegyű) | `431532.226` | OCR drop, ha az első 3 jegy Stereo 70-érvényességi ablakban |

---

## 7. Folyamatok és komponensek közötti interakciók

### 7.1 Autentikáció és tenant scope

Egy autentikált kérés lefutása (a JwtAuthGuard után):

1. A kliens elküldi a kérést `Authorization: Bearer <jwt>` fejléccel.
2. A `JwtAuthGuard` (`apps/api/src/auth/jwt.guard.ts`) ellenőrzi a
   token aláírását és lejáratát, majd a payload-ot
   (`{ sub, email }`) a `req.user` mezőre fűzi.
3. A controller `auth.findEntityById(req.user.sub)`-bal kéri be a
   teljes `User` entitást.
4. A service-szinten az `effectiveOwnerId(user)` hívása adja meg a
   tenant azonosítóját.
5. A lekérdezés `WHERE owner_id = $1 OR owner_id IS NULL` szűrővel
   fut, így a felhasználó látja a saját bérletének adatait és a
   legacy (NULL ownerId) közös rekordokat.

### 7.2 OCR + terület-létrehozás

A három-szintű OCR-pipeline és a területmentés-folyamat:

1. A felhasználó feltölti a `Carte Funciară` fotót / fotókat a
   térképi varázsló 1. lépésében.
2. A SPA `POST /field-geometry/document-extract` multipart kéréssel
   átküldi az API-nak.
3. Az API a `DocumentExtractionService`-en keresztül megpróbál
   olvasni:
   - ha `GEMINI_API_KEY` van, Gemini → strukturált JSON-válasz;
   - ha az nem ad eredményt és `OLLAMA_URL` van, Ollama
     `llava:7b` modell;
   - ha egyik sem, az API `{ok: false, method: "none"}` válasszal
     tér vissza.
4. Ha a szerver fallbackel, a SPA elindítja a `Tesseract.js`-t a
   böngészőben (`apps/web/src/lib/tesseractOcr.ts`).
5. A szegmenssorok normalizálódnak a `segmentTable.ts`-en, és a
   varázsló 2. lépésében szerkeszthetők.
6. A varázsló 3. lépésében a SPA két kérést tesz:
   - `POST /field-geometry/stereo70` — geometria mentése +
     proj4-vel reprojektálás → `FieldInputStereo70` +
     `FieldGeometryWgs84`;
   - `POST /fields` — a kapott `geometryInputId`-vel egy nevesített
     `Field` rekord létrehozása.
7. Az `ActivityService.log()` "Új terület" bejegyzést tesz az
   aktivitásnaplóba.

### 7.3 Művelet kiosztása

1. A tulajdonos a `NewOperationDialog`-ban megadja a műveletet
   (cím, típus, terület, dátum, prioritás, munkás).
2. A SPA `POST /operations` kéréssel küldi az adatot.
3. Az API validálja a típuskulcsot az `OperationTypeService.resolveLabel()`-en
   keresztül; ismeretlen kulcs esetén `BadRequestException`
   (`Ismeretlen művelet típus`).
4. A művelet rekordja létrejön az `ownerId = effectiveOwnerId(user)`-rel,
   és `assigneeId` + `assignedById` mezőkkel.
5. Ha van `assigneeId`, a `NotificationsService.create()` egy
   `Notification` rekordot ír a kiosztott munkás számára.
6. Az `ActivityService.log()` audit-bejegyzést tesz.
7. A SPA frissíti a műveletek listáját.

### 7.4 Gépkép feltöltése

1. A SPA `POST /equipment/:id/image` multipart kéréssel küld egy
   képet.
2. A `Multer FileInterceptor('image')` MIME-típust és méretet
   ellenőriz (max. 8 MB; JPEG/PNG/WebP/GIF).
3. Az `EquipmentService.attachImage()` egyedi nevet ad
   (`<id>-<timestamp>.<ext>`), kiírja az `fs.promises.writeFile()`-vel
   a `process.cwd()/uploads/equipment/` mappába (a Docker-volume-on).
4. Ha volt korábbi kép, az `fs.promises.unlink()` törli (best-effort,
   ENOENT-tel toleráns).
5. Az új relatív URL (`/uploads/equipment/...`) az `Equipment.imageUrl`
   mezőre kerül.
6. A kliens `resolveEquipmentImageUrl()`-lel prefixeli a `VITE_API_URL`-rel,
   és `<img>` címkével megjeleníti.

### 7.5 Komponens-interakciók térképi szinten

A `MapPage.svelte` (~4 000 sor) több alkomponensből áll:

- **Térképi kanvas** (Leaflet): a területek poligonjait rajzolja,
  WGS84 koordinátákkal.
- **Sidebar terület-lista:** kereshető, szűrhető.
- **Háromlépéses varázsló:** új területet visz fel.
- **Szegmenstábla:** a *Lungime segmente* tábla szerkesztője.
- **Aktív terület hover popover:** rövid metaadatokat mutat.

A térkép és a sidebar egyirányú adatfolyamban dolgoznak: a Svelte 5
runes (`$state`, `$derived`) tartják szinkronban a kiválasztott
területet.

---

## 8. Megvalósítás részletei

### 8.1 Backend modulok

| Modul | Felelősség |
|-------|------------|
| `AuthModule` | Regisztráció, bejelentkezés, JwtAuthGuard, profil. |
| `FieldGeometryModule` | Stereo 70 ↔ WGS84, OCR-pipeline. |
| `FieldModule` | Területek + növénytörténet CRUD. |
| `EquipmentModule` | Gépek CRUD, képfeltöltés, üzemóra-napló. |
| `OperationModule` | Műveletek CRUD, kiosztás munkáshoz. |
| `WorkersModule` | Munkások és meghívók kezelése. |
| `CropTypeModule` | Per-bérletű egyedi növénytípusok. |
| `OperationTypeModule` | Per-bérletű egyedi művelettípusok. |
| `NotificationsModule` | Belső in-app értesítések. |
| `ActivityModule` | Aktivitásnapló. |
| `DashboardModule` | Áttekintő statisztikák. |
| `GeocodingModule` | Nominatim proxy. |
| `WeatherModule` | Időjárás-proxy. |

### 8.2 Frontend útvonalak

| Útvonal | Komponens | Mit csinál |
|---------|-----------|-------------|
| `/` | `DashboardPage.svelte` | Áttekintés, statisztika. |
| `/map`, `/map/load/[id]` | `MapPage.svelte` | Térkép + területvarázsló. |
| `/fields`, `/fields/[id]` | `SavedFields.svelte`, `FieldDetailPage.svelte` | Lista + részletek. |
| `/machinery`, `/machinery/[id]` | `MachineryPage.svelte`, `EquipmentDetailPage.svelte` | Gépek. |
| `/operations` | `OperationsPage.svelte` | Műveletek naptári/lista nézete. |
| `/tipusok` | `routes/tipusok/+page.svelte` | Növény-/művelettípus-kezelő. |
| `/workers` | `routes/workers/+page.svelte` | Munkás-meghívás, lista. |
| `/login`, `/register` | auth-űrlapok | Bejelentkezés, regisztráció. |
| `/saved` | `SavedFields.svelte` (offline) | Csak böngészős mentések. |

### 8.3 Vetületi transzformáció

Mindkét oldalon (szerver + kliens) ugyanaz a `proj4` definíciós
sztring szerepel:

```
+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000
+ellps=krass +towgs84=28,-121,-77,0,0,0,0 +units=m +no_defs
```

A Stereo 70 érvényességi ablak (`STEREO70_RO_BOUNDS`):

```
minX = 150_000   maxX = 850_000
minY =  50_000   maxY = 720_000   (méter, Stereo 70)
```

A `stereo70ToLngLat()` / `stereo70ToLatLng()` és a fordított
`latLngToStereo70()` segédfüggvények kapcsolják össze a két
világot.

### 8.4 Statikus képek és feltöltés

A `apps/api/src/main.ts`-ben:

```ts
const uploadsRoot = join(process.cwd(), 'uploads');
mkdirSync(join(uploadsRoot, 'equipment'), { recursive: true });
app.useStaticAssets(uploadsRoot, { prefix: '/uploads/' });
```

Az `EquipmentController` `POST /equipment/:id/image` végpontja a
Multer `FileInterceptor('image')` middleware-én keresztül fogadja
a fájlt; 8 MB méretkorlát és négy MIME-típus engedélyezett.

### 8.5 Konténerizáció

A teljes `docker-compose.yml` (lásd Melléklet/A) három szerviz:

| Szerviz | Image | Port | Volume |
|---------|-------|------|--------|
| `db` | `postgres:16-alpine` | 5432 | `fieldvision_pg` |
| `api` | egyedi (`node:22-alpine`) | 3000 | `fieldvision_uploads` |
| `web` | egyedi (`nginx:1.27-alpine`) | 8080 | — |

A `VITE_API_URL` *build-időben* kerül a `web` képbe.

---

## 9. Tesztelés

### 9.1 Statikus ellenőrzések

Minden commit előtt a következő ellenőrzéseket futtatjuk:

| Parancs | Mit fed le |
|---------|------------|
| `cd apps/api && npm run build` | TypeScript fordítás, dekorátor-hibák. |
| `cd apps/api && npm run lint` | ESLint (autofix-szal). |
| `cd apps/api && npm test` | Jest unit-tesztek (jelenleg minimális). |
| `cd apps/web && npm run check` | `svelte-kit sync` + `svelte-check` + `tsc`. |

### 9.2 Smoke-teszt: docker compose

A teljes stack `docker compose up --build -d`-vel indul; a
következő `curl`-mátrix mentén ellenőriztük a végpontokat:

| Lépés | Várt válasz |
|-------|-------------|
| `POST /auth/register` (érvényes) | 201 + JWT |
| `GET /fields` Bearer-rel | 200 + lista |
| `GET /equipment` | 200 |
| `GET /operations` | 200 |
| `GET /workers` | 200 |
| `GET /crop-types` | 200 + 6 beépített |
| `GET /operation-types` | 200 + 5 beépített |
| `POST /crop-types {key:"canola"}` | 201 + builtin:false |
| `POST /crop-types {key:"wheat"}` | 400 `Beépített kulcs` |
| `POST /operations {type:"bogus"}` | 400 `Ismeretlen művelet típus` |
| `GET /` (nginx :8080) | 200 + HTML |

---

## 10. Eredmények

- **Funkcionálisan teljes**: a területfelvitel három útja (OCR, kézi,
  rajzolás), a gép- és műveletkezelés, a munkáskezelés meghívóval,
  a saját típusok hozzáadása mind működik.
- **Magyar UI**, román szakmai terminológiával (`Carte Funciară`,
  `Lungime segmente`), magyar hibaüzenetekkel.
- **Multi-tenant** scope minden domain entitáson.
- **Statikus képkiszolgálás** Docker-volume mögött.
- **Reprodukálható deploy**: `docker compose up --build`.
- **Konzisztens vetületi transzformáció** szerveren és kliensen.
- **Kódméret:** kb. 21 000 sor (~9 600 TypeScript + ~11 500 Svelte).
- **API:** 14 controller, ~61 REST-végpont.
- **Adatbázis:** 13 entitás, ownerId-indexszel.

---

## 11. Jövőbeli fejlesztési lehetőségek

1. **Tesztlefedettség bővítése.** Playwright e2e-tesztek a fő
   útvonalakra; service-szintű Jest-tesztek a domain-modulokra.
2. **Migrációs út élesüzemre.** A `synchronize: true` lecserélése
   `migration:create`-tel.
3. **Refresh token + rövid lejáratú access token.** Biztonságosabb
   munkamenet.
4. **Push / e-mail értesítés.** A `NotificationsService`-be
   publisher illesztése (Resend, Postmark, Web Push API).
5. **Offline-első PWA.** A `tesseract.js` és a `proj4` már böngészőben
   futnak; Service Worker-rel a mentett területek offline is
   láthatóak.
6. **Többnyelvűsítés (i18n).** Magyar mellett román és angol.
7. **CSV / SHP export.** A területek QGIS-be importálható shape-fájlba.
8. **Több ország kataszteri sémája.** Magyarországi `EOV` (HD72),
   ukrán/szlovák megfelelőik támogatása.
9. **Audit-log bővítés.** Az `Activity`-t bővíteni eseményobjektummal
   (entity-típus, korábbi és új érték).

---

## 12. Összefoglalás

A `FieldVision` projekt egy konkrét, valós igényre — a Romániában
gazdálkodó, magyar anyanyelvű földbirtokosok kataszteri adatainak
digitalizálására — kínál teljes körű, böngészőből használható,
modern szoftvermegoldást. A rendszer architektúrája klasszikus
háromrétegű: egy NestJS API, egy SvelteKit alapú statikus SPA és
egy PostgreSQL adatbázis, Docker-konténerekben együtt futtatva.

Tervezési döntésekben a fő szempont az **egyszerűség** és a
**megbízhatóság** volt: a több-bérlős modell egyetlen helper
függvényen (`effectiveOwnerId`) áll, a vetületi transzformáció és
koordináta-parser ugyanaz a kódbázis szerveren és kliensen, az
OCR-pipeline három szinten gondoskodik a futásról, a feltöltött
fájlok docker-volume mögött lakó statikus fájlok.

A dolgozat bemutatta a projekt domain-hátterét, a támogatott
funkciókat, a használt technológiákat, a magas-szintű architektúrát,
az adatbázis-sémát és a fő folyamatokat. A három, draw.io-szerkesztővel
módosítható ábra (use-case, ERD, rendszerarchitektúra) a `docs/diagrams/`
mappában érhető el.

---

## 13. Hivatkozások

A felsorolás minden eleméhez utolsó hozzáférés dátuma: 2026-05-19.

- NestJS — *Documentation*, https://docs.nestjs.com/
- TypeORM — *Documentation*, https://typeorm.io/
- SvelteKit — *Documentation*, https://kit.svelte.dev/docs
- Svelte 5 — *Runes*, https://svelte.dev/docs/svelte/runes
- Vite — *Documentation*, https://vitejs.dev/
- PostgreSQL 16 — *Documentation*, https://www.postgresql.org/docs/16/
- TypeScript — *Documentation*, https://www.typescriptlang.org/docs/
- proj4js — *Repository*, https://github.com/proj4js/proj4js
- EPSG.io — *EPSG:3844 — Pulkovo 1942(58) / Stereo70*,
  https://epsg.io/3844
- OpenStreetMap — *Nominatim Usage Policy*,
  https://operations.osmfoundation.org/policies/nominatim/
- Leaflet — *Documentation*, https://leafletjs.com/reference.html
- Tesseract.js — *Repository*, https://github.com/naptha/tesseract.js
- Google Gemini API — *Documentation*,
  https://ai.google.dev/gemini-api/docs
- Ollama — *Documentation*, https://ollama.com/library
- Docker Compose — *Documentation*, https://docs.docker.com/compose/
- nginx — *Documentation*, https://nginx.org/en/docs/
- ANCPI — *Agenția Națională de Cadastru și Publicitate Imobiliară*,
  https://www.ancpi.ro/
- class-validator — *Documentation*,
  https://github.com/typestack/class-validator
- diagrams.net (draw.io) — *Documentation*,
  https://www.drawio.com/doc/

---

## 14. Mellékletek

### A. `docker-compose.yml` (teljes szöveg)

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${DATABASE_USER:-fieldvision}
      POSTGRES_PASSWORD: ${DATABASE_PASSWORD:-fieldvision}
      POSTGRES_DB: ${DATABASE_NAME:-fieldvision}
    ports:
      - "${DATABASE_PORT:-5432}:5432"
    volumes:
      - fieldvision_pg:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U fieldvision -d fieldvision']
      interval: 5s
      timeout: 5s
      retries: 5

  api:
    build:
      context: ./apps/api
      dockerfile: Dockerfile
    environment:
      DATABASE_HOST: db
      DATABASE_PORT: 5432
      DATABASE_USER: ${DATABASE_USER:-fieldvision}
      DATABASE_PASSWORD: ${DATABASE_PASSWORD:-fieldvision}
      DATABASE_NAME: ${DATABASE_NAME:-fieldvision}
      PORT: ${PORT:-3000}
      GEMINI_API_KEY: ${GEMINI_API_KEY:-}
      GEMINI_MODEL: ${GEMINI_MODEL:-gemini-1.5-flash}
      OLLAMA_URL: ${OLLAMA_URL:-}
      OLLAMA_VISION_MODEL: ${OLLAMA_VISION_MODEL:-llava:7b}
    ports:
      - '${PORT:-3000}:3000'
    volumes:
      - fieldvision_uploads:/app/uploads
    depends_on:
      db:
        condition: service_healthy

  web:
    build:
      context: ./apps/web
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ${VITE_API_URL:-http://localhost:3000}
    ports:
      - '${WEB_PORT:-8080}:80'
    depends_on:
      - api

volumes:
  fieldvision_pg:
  fieldvision_uploads:
```

### B. proj4 EPSG:3844 definíciós sztring

```
+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000
+ellps=krass +towgs84=28,-121,-77,0,0,0,0 +units=m +no_defs
```

### C. Környezeti változók

| Változó | Példa | Magyarázat |
|---------|-------|------------|
| `DATABASE_HOST` | `db` | Postgres host (Docker-hálózati név). |
| `DATABASE_PORT` | `5432` | Postgres port. |
| `DATABASE_USER` | `fieldvision` | DB felhasználó. |
| `DATABASE_PASSWORD` | `fieldvision` | DB jelszó. |
| `DATABASE_NAME` | `fieldvision` | DB név. |
| `PORT` | `3000` | API port. |
| `WEB_PORT` | `8080` | nginx port. |
| `GEMINI_API_KEY` | *(üres)* | Gemini OCR aktiválása. |
| `GEMINI_MODEL` | `gemini-1.5-flash` | A használt Gemini-modell. |
| `OLLAMA_URL` | *(üres)* | Helyi Ollama URL. |
| `OLLAMA_VISION_MODEL` | `llava:7b` | Ollama-modell. |
| `VITE_API_URL` | `http://localhost:3000` | Build-időben a web-be kerül. |
| `AUTH_JWT_EXPIRES_IN` | `7d` | JWT-lejárat. |
| `AUTH_JWT_SECRET` | *(titok)* | JWT-aláíró kulcs. |

### D. Draw.io-fájlok renderelése

A `docs/diagrams/*.drawio` fájlok közvetlenül megnyithatók:

- böngészőben: <https://app.diagrams.net/> → "Open Existing Diagram"
  → válaszd ki a fájlt;
- VS Code-ban: `hediet.vscode-drawio` bővítményt telepítve a `.drawio`
  fájlok WYSIWYG-szerkeszthetők;
- parancssorban (LaTeX-integrációhoz):

```bash
# Egy ábra SVG-be:
npx @hediet/drawio-export -i docs/diagrams/system-architecture.drawio \
                          -o docs/diagrams/system-architecture.svg \
                          --format svg
# Mind a három ábrát egyszerre PNG-be:
for f in docs/diagrams/*.drawio; do
  drawio --export --format png --output "${f%.drawio}.png" "$f"
done
```

A LaTeX-be való illesztés példája:

```latex
\begin{figure}[H]
  \centering
  \includegraphics[width=\textwidth]{docs/diagrams/system-architecture.svg}
  \caption{FieldVision rendszerarchitektúra}
  \label{fig:arch}
\end{figure}
```

---

*A dokumentum vége. A diagramok forrása szerkeszthető draw.io-fájl
formátumban él a `docs/diagrams/` mappában. Pandoc-konverzió a
Markdown-szövegre: `pandoc docs/dolgozat.md -o dolgozat.tex`.*
