# CodeLab TODO: predlozi i izmene

Ovde idu predlozi i planirane izmene za CodeLab (`tiny_codelab`, `filter_codelab`, `qtype_codelab`, `codelab-runner`)
koji proizlaze iz nastavnih planova. Urađena stavka se briše odavde i upisuje u CHANGELOG. Kod, README i CHANGELOG na
engleskom; novi stringovi idu u svih 15 jezika (`lang/*`), sa `sr_lt` i `sr_cr` obavezno. Opšta revizija CodeLab-a je
u `PLAN-06-revizija-i-unapredjenja.md` (van repo-a).

Izvor (2026-12-04): nastavni plan i program za profil elektrotehničar informacionih tehnologija (`tit_sp_12_2024.pdf`):
- **Veb dizajn, II razred**: osnovni pojmovi JavaScript-a „kroz zadatke specifične za uvodnu nastavu programiranja
  (promenljive, izrazi, grananje, petlje, nizovi, funkcije)“;
- **Veb programiranje, III razred**: klijentski skript jezici (tipovi, `var`/`let`/`const`, opseg, operatori,
  `switch`, sve petlje, funkcije, objekti, `Set`, `Map`, nizovi, stringovi, datumi) i **Node.js** (moduli, NPM, `fs`,
  `path`, `url`, `events`, CSV, async/await); IV razred C#/ASP.NET (samo konzolni deo je izvodljiv);
- **Zaštita informacionih sistema, IV razred**: „učenici u jeziku koji su učili napišu program koji simulira algoritam
  šifrovanja/dešifrovanja“ (Cezar, Plejfer, transpozicija);
- **Razvoj softverskih projekata, IV razred**: modularni, testabilni programi, jedinično testiranje.

Veb deo (DOM, događaji, forme, canvas, fetch, React) je u `moodle-filter_weblab/TODO.md`; SQL u
`moodle-filter_dblab/TODO.md`.

**Pitanje za maintainera:** CodeLab ima svoj Web Lab (HTML/CSS/JS pregled od 1.24.0, ocenjivanje u jsdom-u na runner-u od
1.45.0), a postoji i poseban plugin WebLab. Predlozi za Veb dizajn su upisani u WebLab; treba dogovoriti koji od ta dva
je glavni za nastavu veba, da se isti posao ne radi dvaput.

Stavke označene **[dizajn]** traže odobrenje maintainera pre koda.

---

## 1. Šta danas ima i šta fali

| Potreba iz plana | CodeLab danas | Fali |
|---|---|---|
| Python moduli (`import` drugog fajla primera) | primeri sa više fajlova; na runner-u rade moduli za JS i TS | `import` drugog `.py` fajla na runner-u ne radi (fajl je samo u radnom folderu); staviti ga i pored programa, kao za JS |
| NPM paketi | – | mala bela lista paketa unapred instaliranih na runner-u (npr. `csv-parse`, `dayjs`, `lodash`) **[dizajn]** |
| async/await, Promise, događaji (`events`) | radi u Node-u, šabloni u dijalogu | vremenski limit i redosled ispisa jasno prikazani |
| Node HTTP server (Veb programiranje III) | – | **režim servera**: runner pokrene program, pošalje zadate HTTP zahteve i vrati odgovore **[dizajn]** |
| Jedinično testiranje (RSP IV) | qtype testovi su ulaz/izlaz | **testovi funkcija** (poziv funkcije sa argumentima, poređenje rezultata) **[dizajn]** |
| C# i LINQ (Veb programiranje IV, konzolni deo) | C# na runner-u | proveriti da li runner-ov C# podržava LINQ (`System.Linq`) i dodati šablon |

## 2. Faze

### K3: Režim HTTP servera za Node (`L`) **[dizajn]**

- Runner pokreće učenikov program (`http.createServer` ili `express` sa bele liste), čeka da sluša na zadatom portu
  unutar sandbox-a, šalje listu zahteva iz pitanja (`GET /api/todos`, `POST` sa JSON telom) i vraća status, zaglavlja i
  telo; zatim gasi proces. Bez mreže ka spolja.
- Prikaz u konzoli kao niz zahtev → odgovor; `qtype_codelab` poredi odgovore sa očekivanim (status, JSON polja).
- Bezbednost: isti bubblewrap, ograničenje vremena i memorije, port samo na loopback-u sandbox-a.

### K4: Testovi funkcija (`M`) **[dizajn]**

- Vrsta testa „poziv funkcije“: pitanje navodi ime funkcije, argumente i očekivani rezultat; runner dodaje mali
  harness po jeziku (JS, Python, Java, C#, C++) i poredi rezultat; prikaz kao lista testova prošao/pao (kao jedinični
  testovi). Za RSP IV i za zadatke tipa „napiši funkciju“.

## 3. Redosled

Dizajn-komentari za K3 i K4 na `tiny_codelab` issue listi (redosled po odgovoru maintainera).
