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

Stavke označene **[dizajn]** traže odobrenje maintainera pre koda.

---

## 1. Šta danas ima i šta fali

| Potreba iz plana | CodeLab danas | Fali |
|---|---|---|
| JS osnove (promenljive, tipovi, grananje, petlje, funkcije, nizovi) | jezik `javascript` (Node.js na runner-u), šabloni „čitanje niza“ i poslednji | šabloni i primeri za sve teme plana: `switch`, `for…in`/`for…of`, `do…while`, objekti, `Set`, `Map`, stringovi, `Date` |
| Node.js moduli (`import`/`export`, `require`) | jedan fajl | **više fajlova u primeru** (moduli), ulazni fajlovi za Node (kao za Python u pregledaču) |
| `fs`, `path`, CSV | zavisi od runner-a (bubblewrap sandbox) | dokumentovano radno okruženje sa ulaznim fajlovima i prikazom izlaznih fajlova (kao „Files after a run“ za Python) |
| NPM paketi | – | mala bela lista paketa unapred instaliranih na runner-u (npr. `csv-parse`, `dayjs`, `lodash`) **[dizajn]** |
| async/await, Promise, događaji (`events`) | radi u Node-u | primeri; vremenski limit i redosled ispisa jasno prikazani |
| Node HTTP server (Veb programiranje III) | – | **režim servera**: runner pokrene program, pošalje zadate HTTP zahteve i vrati odgovore **[dizajn]** |
| Šifre u izabranom jeziku (ZIS) | svi jezici | šabloni Cezar, Vižner, transpozicija, Plejfer u C, C++, Python, Java, C#, JS |
| Jedinično testiranje (RSP IV) | qtype testovi su ulaz/izlaz | **testovi funkcija** (poziv funkcije sa argumentima, poređenje rezultata) **[dizajn]** |
| C# i LINQ (Veb programiranje IV, konzolni deo) | C# na runner-u | proveriti da li runner-ov C# podržava LINQ (`System.Linq`) i dodati šablon |

## 2. Faze

### K1: Šabloni i primeri po planu (S)

- Šablonska biblioteka (`amd/src/codetemplates.js`) za `javascript` dopuniti do istog skupa kao C/Python (niz, bubble
  sort, binarna pretraga, matrica, zapisi, rekurzija) i dodati JS teme iz plana: `switch`, petlje `for…in`, `for…of`,
  `do…while`, objekti i metode, `Set` i `Map`, rad sa stringovima, `Date`, `Promise` i `async/await`, `events`.
- Šabloni šifara (Cezar, Vižner, transpozicija kolona, Plejfer) u svim jezicima koji imaju šablone; ulaz: ključ i tekst.
- Naslovi i opisi šablona kroz lang stringove (15 jezika).

### K2: Više fajlova i fajlovi za Node (`M`) **[dizajn]**

- Primer sa više fajlova (kartice u editoru: `main.js`, `math.js`, `data.csv`), `import`/`export` i `require` između
  njih; runner dobija sve fajlove u radnom direktorijumu. Isto bi koristilo i Python (`import modul`) i C (više `.c`).
- Ulazni fajlovi za Node na runner-u i prikaz izlaznih fajlova posle pokretanja (postoji za Python u pregledaču, commit
  `a14699f`); vežba „pročitaj CSV, izračunaj, upiši rezultat u novi CSV“.
- `qtype_codelab`: provera sadržaja izlaznog fajla uz stdout.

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

K1 odmah (bez dizajna), zatim dizajn-komentari za K2, K3 i K4 na `tiny_codelab` issue listi (redosled po odgovoru
maintainera).
