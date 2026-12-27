# CodeLab TODO: predlozi i izmene

Ovde idu predlozi i planirane izmene za CodeLab (`tiny_codelab`, `filter_codelab`, `qtype_codelab`, `codelab-runner`)
koji proizlaze iz nastavnih planova. Urađena stavka se briše odavde i upisuje u CHANGELOG. Kod, README i CHANGELOG na
engleskom; novi stringovi idu u svih 28 jezika (`lang/*`), sa `sr_lt` i `sr_cr` obavezno. Opšta revizija CodeLab-a je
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

---

## 2. Editor: mogućnosti Monaco-a koje još ne koristimo (plan od 2026-12-13)

Već koristimo: tačke prekida i uslovne tačke, dekoracije (trenutna linija), hover, diff editor (Compare with solution),
sticky scroll, bojenje zagrada, markere grešaka (`intellisense.js`). Ispod je ono što fali, redom kojim predlažem da
ide. Svaka stavka je zasebno izdanje; stringovi idu u svih 28 jezika, `check-review` i node testovi pre pusha.
Stavke sa **[dizajn]** traže odobrenje pre koda.

### 2.0 Find the bug: klik na liniju u editoru (odobreno 2026-12-13, opcija 1)
Marker prati svoju liniju, radio dugmad ostaju kao rezerva (telefon, čitač ekrana, tastatura).
- [x] Korak 1: opcija `markLine` u `amd/src/monaco.js` (`attachMarkLine`, `getMarkedLine`, `setMarkedLine`,
  `onMarkedLineChange`, stil u `frame.html`), test `devtools/cdp-codelab-markline.mjs`. Komitovano lokalno.
- [x] Korak 2 (`qtype_codelab`, `attempt.js`, modul `findbug.js`; urađeno lokalno 2026-12-13, test `devtools/cdp-codelab-findbug-click.mjs`): uključiti `markLine` za Find the bug; pretvarati liniju markera u liniju
  ŠABLONA (diff trenutnog programa prema šablonu; izmenjena linija zadržava marker, obrisana ga uklanja i javlja
  "Choose the line with the bug"); sinhronizovati sa skrivenim poljem `bugline` i radio dugmadima; posle `setValue`
  ponovo postaviti marker; pregled: marker samo za čitanje i tačna linija kad je dozvoljeno.
- [x] (provereno 2026-12-13: `cdp-codelab-findbug-phone.mjs`, dodir na broj linije, Alt+M, najava `role=status` "Line with the bug Line N") Korak 3: telefon (margina je mala meta, radio lista ostaje glavni put), tastatura, `aria` tekst markera.
- [x] (provereno: 68 node testova, `findbug.test.mjs`, `cdp-codelab-findbug-click.mjs`) Korak 4: node testovi preslikavanja linija (dodata, obrisana, izmenjena linija iznad) + CDP test klik,
  dodavanje linije, Submit and finish.
- [~] (kod i stringovi gotovi i pusovani; ZIP-ovi i Marketplace tek na kraju roadmapa, odluka 2026-12-13) Korak 5: izdanje tiny 1.49.0 + qtype 1.30.0 (zavisnost raste zajedno), CHANGELOG, README, `description.html`,
  stringovi u svih 28 jezika, ZIP-ovi.

### 2.1 Zaključani regioni (read-only delovi koda)
Danas su prefix i suffix skriveni, ne zaključani. Zaključani delovi su vidljivi, ali se ne mogu menjati, pa učenik vidi
ceo program a menja samo svoj deo. Dobro za Find the bug (menja se samo prava linija), za dopunjavanje i za zadatke sa
gotovim okvirom.
- [x] (urađeno 2026-12-13, lokalno: `lockedRanges`/`lockedLabel`, `setLockedRanges`, `getLockedRanges`, izmena koja dodiruje zaključanu liniju se odmah poništava, test `devtools/cdp-codelab-locked.mjs`; ostaje: undo/redo i nalepljivanje test, qtype polje) Opcija `lockedRanges` u `createEditor`: lista opsega, izmene koje dodiruju opseg se odbijaju (Monaco nema ugrađeno;
  preko `onWillType`/`executeEdits` presretanja i modelskog `onDidChangeContent` poništavanja), siva pozadina i
  `aria-readonly` na opsegu.
- [x] (urađeno 2026-12-13: qtype 1.31.0 polje `lockframe`, 28 jezika) Qtype polje "zaključaj prefiks i sufiks" umesto skrivanja **[dizajn]** (kompatibilnost: skriveni ostaje podrazumevan).
- [x] (urađeno 2026-12-13, `devtools/cdp-codelab-locked.mjs`) Testovi: ukucavanje, brisanje, nalepljivanje preko granice opsega, undo/redo.

- [x] (urađeno 2026-12-13, qtype polje `bugsafe` "Lines that are not the bug", Advanced; zaključavanje cele linije sa bugom bi otkrilo rešenje, zato nastavnik zaključava samo linije koje nisu bug; test `devtools/cdp-codelab-findbug-safe.mjs`) Find the bug: zaključane linije koje nisu bug.

### 2.2 Inline poruke ispod linije (view zones i content widgeti)
Blok između linija koda za objašnjenje greške, napomenu nastavnika ili "ovde je bug" u pregledu.
- [x] (urađeno lokalno 2026-12-13, test `devtools/cdp-codelab-notes.mjs`; ostaje: jezički stringovi, boje proveriti u tamnoj temi) `addLineNote(line, text, kind)` i `clearLineNotes()` u `createEditor` (`changeViewZones`), tekst iz jezičkih stringova,
  boje za svetlu i tamnu temu, tastaturna dostupnost (`role="note"`).
- [x] (urađeno 2026-12-13, qtype daef25b; ostaje test na pravom pitanju) Upotreba 1: pregled Find the bug pitanja ("The bug is on line N" ispod te linije).
- [x] (urađeno 2026-12-13, test `devtools/cdp-codelab-errnote.mjs`: Python, Java, C# objašnjenje greške i ispod linije) Upotreba 2: poruka kompajlera ispod linije umesto samo u konzoli, uz postojeće AI objašnjenje.
- [x] (urađeno 2026-12-13: qtype 1.32.0, tabela `qtype_codelab_notes`, servis `qtype_codelab_save_note`, `amd/src/notes.js`; vide je svi nastavnici kursa, učenik gde pregled prikazuje komentare nastavnika; privacy export/brisanje; test `devtools/cdp-codelab-notes-teacher.mjs`, PHPUnit `notes_test`; nije probano na pravom pokušaju kviza) Upotreba 3: nastavnikova napomena uz liniju u odgovoru učenika.

### 2.3 Inlay hints (sivi tekst u kodu)
Imena parametara (`f(x: 3)`), tipovi promenljivih, a u Step režimu vrednost promenljive na kraju linije. Za početnike
je objašnjenje bez dodatnog prozora; korisno za sve jezike, ne samo za jedno pitanje.
- [x] (urađeno lokalno 2026-12-13: `amd/src/inlay.js`, parametri za Python/JS/TS/C/C++/Java/C# iz definicija istog programa, test `devtools/cdp-codelab-inlay.mjs`; tipovi promenljivih urađeni 2026-12-27: tiny 1.58.0 + runner 0.41.0, test `devtools/cdp-codelab-types.mjs`) `registerInlayHintsProvider` po jeziku: Python i JavaScript preko jednostavnog parsera, C#/Java/C/C++ preko
  postojećih jezičkih servisa runner-a gde već vraćaju tipove.
- [x] (urađeno) Vrednosti u Step režimu iz `setValues` (već postoji za hover) kao hintovi na liniji.
- [x] (urađeno: `getPrefs().hints`, meni Editor settings, 28 jezika; parametri se ne prikazuju uz noassist) Podešavanje "Prikaži savete u kodu" (ličnu opciju čuvamo kao ostale `getPrefs`), isključeno kad je `noassist`.

### 2.4 Brze popravke (code actions, sijalica)
Uz grešku kompajlera ili intellisense marker ponuditi popravku jednim klikom (dodaj `;`, dodaj dvotačku, zatvori zagradu).
- [x] (urađeno 2026-12-13: `amd/src/quickfix.js`, ; ) ] } u C/C++/Java/C# po poruci kompajlera, : i ) u Pythonu; test `devtools/cdp-codelab-quickfix.mjs`) `registerCodeActionProvider` za najčešće greške početnika po jeziku (lista iz postojećih AI objašnjenja grešaka).
- [x] (urađeno) Isključeno kad je `noassist` i u testu; opciona veza sa AI objašnjenjem (postojeći `aihint`).
- [x] (gotovo 2026-12-13: događaj fix u istoriji odgovora, "Korišćene brze popravke" samo u vremenskoj liniji pregleda, tj. samo nastavniku) Brojač upotrebe u analitici da vidimo da li pomaže ili samo rešava zadatak umesto učenika **[dizajn]**.

### 2.5 Diff u istoriji pisanja
Timeline odgovora već postoji; dodati inline diff između dve tačke istorije.
- [x] (urađeno 2026-12-13 u qtype: <select> "Uporedi sa" prethodnim, početkom, konačnim; sopstveni line diff umesto Monaco diff editora, test devtools/cdp-codelab-historydiff.mjs) `createDiffEditor` sa `renderSideBySide: false` između izabrane i prethodne verzije odgovora (qtype `history.js`).
- [x] (urađeno) Pregled u nastavnikovom prikazu odgovora: izbor dve tačke na vremenskoj liniji.

### 2.6 Sklapanje blokova (folding)
Za duge programe i nastavnika koji pregleda mnogo odgovora.
- [x] (gotovo 2026-12-13: folding.js za jezike sa zagradama, indentation za Python, foldAll/unfoldAll u editoru, dugme u qtype pregledu, 28 jezika, node + CDP test) Proveriti da li je folding uključen u `frame.html`/opcijama, uključiti `folding: true`, `foldingStrategy: 'indentation'`
  za Python, jezička pravila za ostale; dugme "Sklopi sve" u pregledu.

### 2.7 Minimap i anotacije na traci skrolovanja
- [x] (gotovo 2026-12-13: minimap od 40 linija, ne na telefonu; markeri tačke prekida, linije sa bugom, trenutne linije; greške Monaco crta sam) U pregledu i u dugim programima uključiti minimap ili samo markere na traci skrolovanja: greške, linija sa
  bugom, tačke prekida; isključeno na telefonu.

### 2.8 Prečice i pomoć
- [x] (gotovo 2026-12-13: shortcuts.js + details u dijalogu, 15 stringova u 28 jezika) Mali "Prečice" prikaz u dijalogu: višestruki kursori, preimenovanje, komentar linije, sklapanje. Samo tekst, bez
  koda editora; stringovi u 28 jezika.

### 2.9 Za kasnije (nije planirano)
- [x] (urađeno 2026-12-13: `amd/src/codelens.js`, linkovi "Run" i "Step" iznad `main` / `__main__` bloka, opcija `lens` u `createEditor`, filter viewer je koristi; test `devtools/cdp-codelab-codelens.mjs`; "Run test" po funkciji urađen 2026-12-27: tiny 1.54.0 `lens.links`, qtype 1.36.0 `functionlens.js`) **CodeLens**
- [x] (urađeno 2026-12-13: `amd/src/ghost.js`, pravila a ne model: dvotačka ili zagrada bloka, brojačka petlja, parametri main-a, `__main__`; Tab; podešavanje u Editor settings; test `devtools/cdp-codelab-ghost.mjs`) **Inline completions**.
- **Semantic highlighting** za sopstvene jezike (nije planirano, mala korist).
- Inline completions iz AI-ja Moodle-a (ne samo pravila) **[dizajn]**: pedagoški rizik da predlog reši zadatak.

### Redosled i zavisnosti
2.0 (u toku) → 2.1 zaključani regioni (traži ga i 2.0 u punom obliku) → 2.2 inline poruke (pregled Find the bug) →
2.3 inlay hints → 2.4 brze popravke → 2.5 diff u istoriji → 2.6 folding → 2.7 minimap → 2.8 prečice.
Svaka stavka: tiny_codelab izdanje, pa qtype/filter ako ih koriste (zavisnost raste zajedno), CDP test u `devtools`,
`check-review` i ESLint u WSL-u, pa upload na Marketplace.
