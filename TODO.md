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

**Odluka (2026-12-13): podela po nivou.** CodeLab Web Lab (HTML/CSS/JS pregled od 1.24.0, ocenjivanje u jsdom-u na
runner-u od 1.45.0) je uvodni nivo: jedan zadatak, pregled pored koda, veb u okviru kursa programiranja. WebLab
(`filter_weblab`, `tiny_weblab`, `qtype_weblab`) je za ozbiljnu nastavu veba (Veb dizajn II, Veb programiranje III):
sajt od više fajlova, DOM i događaji, React, Tailwind, lažni REST, ocenjivanje u pregledaču i rubrika. Nove veb
funkcije idu u WebLab, ne u CodeLab Web Lab. Preostalo: jedna rečenica o podeli u Marketplace opisima oba plugina.

Stavke označene **[dizajn]** traže odobrenje maintainera pre koda.

---

## 1. Šta danas ima i šta fali

Nema otvorenih stavki: sve što je plan tražio je urađeno (poslednje: NPM paketi na runner-u 0.33.0 i dva šablona).
