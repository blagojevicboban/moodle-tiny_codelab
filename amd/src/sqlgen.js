// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Sample data for SQL tables: rows generated from the name and type of each column (names, cities, e-mails, dates,
 * prices; a foreign key takes the keys of the table it refers to), and tables read from CSV files with the type of each
 * column guessed from its values. Same seed, same rows.
 *
 * @module     tiny_codelab/sqlgen
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Most rows generated or imported at once. */
export const MAX_ROWS = 500;

const FIRST = ['Ana', 'Marko', 'Jelena', 'Nikola', 'Milica', 'Stefan', 'Ivana', 'Luka', 'Sara', 'Petar', 'Teodora', 'Vuk',
    'Mina', 'Lazar', 'Katarina', 'Ognjen', 'Tijana', 'Filip', 'Dunja', 'Aleksa'];
const LAST = ['Petrovic', 'Jovanovic', 'Nikolic', 'Ilic', 'Markovic', 'Djordjevic', 'Stojanovic', 'Popovic', 'Pavlovic',
    'Kostic', 'Lukic', 'Savic', 'Milosevic', 'Todorovic', 'Ristic'];
const CITIES = ['Beograd', 'Novi Sad', 'Nis', 'Kragujevac', 'Subotica', 'Cacak', 'Kraljevo', 'Zrenjanin', 'Pancevo',
    'Valjevo', 'Uzice', 'Sombor', 'Smederevo', 'Leskovac'];
const TITLES = ['Na Drini cuprija', 'Prokleta avlija', 'Dervis i smrt', 'Seobe', 'Tvrdjava', 'Necista krv', 'Hazarski recnik',
    'Gospodjica', 'Travnicka hronika', 'Koreni', 'Rani jadi', 'Basta, pepeo'];
const PRODUCTS = ['Keyboard', 'Mouse', 'Monitor', 'Laptop', 'Printer', 'Headphones', 'Webcam', 'USB stick', 'Router',
    'Tablet', 'Speaker', 'Charger'];
const SUBJECTS = ['Databases', 'Programming', 'Mathematics', 'Physics', 'English', 'Networks', 'Web design', 'Algorithms'];

/**
 * A small seeded random number generator, so the same seed gives the same rows.
 *
 * @param {number} seed
 * @returns {function(): number} numbers in [0, 1)
 */
export const seeded = (seed) => {
    // Park-Miller: the products stay below 2^53, so no bitwise operations are needed.
    let a = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => {
        a = (a * 16807) % 2147483647;
        return (a - 1) / 2147483646;
    };
};

/**
 * The length of a VARCHAR(n) or CHAR(n) type, or 0.
 *
 * @param {string} type
 * @returns {number}
 */
const lengthOf = (type) => {
    const m = String(type).match(/^\s*(?:VAR)?CHAR\s*\(\s*(\d+)\s*\)/i);
    return m ? Number(m[1]) : 0;
};

/**
 * What kind of values fit a column, from its name, its type and the name of its table.
 *
 * @param {Object} col {name, type, pk, autoIncrement, fk}
 * @param {string} table
 * @returns {string}
 */
export const kindOf = (col, table = '') => {
    const name = String(col.name || '').toLowerCase();
    const type = String(col.type || '').toUpperCase();
    const tbl = String(table).toLowerCase();
    const rules = [
        // A key of another table is a number, also when its name says city or year.
        [/_id$/, 'int'],
        [/^(first_?name|firstname|ime)$/, 'first'],
        [/^(last_?name|lastname|surname|prezime)$/, 'last'],
        // Whole words of the name (between underscores), so grade is not grad and market is not mark.
        [/(^|_)e_?mail($|_)/, 'email'],
        [/(^|_)(phone|telefon|tel|mobile)($|_)/, 'phone'],
        [/(^|_)(city|grad|mesto|town)($|_)/, 'city'],
        [/(^|_)(address|adresa|street|ulica)($|_)/, 'address'],
        [/(^|_)(title|naslov)($|_)/, 'title'],
        [/(^|_)(price|cena|amount|iznos|total|salary|plata|cost)($|_)/, 'money'],
        [/(^|_)(quantity|kolicina|qty)($|_)/, 'quantity'],
        [/(^|_)(year|godina)($|_)/, 'year'],
        [/(^|_)(grade|ocena|mark)($|_)/, 'grade'],
        [/(^|_)(age|starost)($|_)/, 'age'],
    ];
    for (const [re, kind] of rules) {
        if (re.test(name)) {
            return kind;
        }
    }
    if (/^(name|naziv|full_?name|ime_prezime)$/.test(name)) {
        if (/product|item|artikal|proizvod/.test(tbl)) {
            return 'product';
        }
        if (/course|subject|predmet|kurs/.test(tbl)) {
            return 'subject';
        }
        if (/city|grad/.test(tbl)) {
            return 'city';
        }
        return 'person';
    }
    if (/^DATETIME|^TIMESTAMP/.test(type)) {
        return 'datetime';
    }
    if (/^DATE/.test(type)) {
        return 'date';
    }
    if (/^(BOOL|BOOLEAN|TINYINT\s*\(\s*1\s*\))/.test(type)) {
        return 'bool';
    }
    if (/^(DECIMAL|NUMERIC|FLOAT|DOUBLE|REAL)/.test(type)) {
        return 'decimal';
    }
    if (/INT/.test(type)) {
        return 'int';
    }
    if (/^ENUM/.test(type)) {
        return 'enum';
    }
    return 'text';
};

/**
 * A number with two digits.
 *
 * @param {number} n
 * @returns {string}
 */
const two = (n) => String(n).padStart(2, '0');

/** A value of each kind of column; c has col, first, last, pick, between, n (row number), fit and unique. */
const VALUES = {
    first: (c) => c.fit(c.unique(c.first)),
    last: (c) => c.fit(c.unique(c.last)),
    person: (c) => c.fit(c.unique(`${c.first} ${c.last}`)),
    email: (c) => c.fit(`${c.first}.${c.last}${c.n}@example.com`.toLowerCase()),
    phone: (c) => c.fit(`06${c.between(0, 9)}${c.between(1000000, 9999999)}`),
    city: (c) => c.fit(c.unique(c.pick(CITIES))),
    address: (c) => c.fit(`${c.pick(['Glavna', 'Skolska', 'Kneza Milosa', 'Cara Dusana'])} ${c.between(1, 120)}`),
    title: (c) => c.fit(c.unique(c.pick(TITLES))),
    product: (c) => c.fit(c.unique(c.pick(PRODUCTS))),
    subject: (c) => c.fit(c.unique(c.pick(SUBJECTS))),
    money: (c) => (c.between(100, 100000) / 100).toFixed(2),
    quantity: (c) => String(c.between(1, 20)),
    year: (c) => String(c.between(1950, 2026)),
    grade: (c) => String(c.between(1, 5)),
    age: (c) => String(c.between(15, 70)),
    date: (c) => `${c.between(2020, 2026)}-${two(c.between(1, 12))}-${two(c.between(1, 28))}`,
    datetime: (c) => `${c.between(2020, 2026)}-${two(c.between(1, 12))}-${two(c.between(1, 28))} ${two(c.between(7, 21))}:00:00`,
    bool: (c) => String(c.between(0, 1)),
    decimal: (c) => (c.between(0, 100000) / 100).toFixed(2),
    'int': (c) => String(c.col.unique ? c.n : c.between(1, 100)),
    'enum': (c) => {
        const options = [...String(c.col.type).matchAll(/'([^']*)'/g)].map((m) => m[1]);
        return options.length ? c.pick(options) : '';
    },
    text: (c) => c.fit(`${c.col.name}_${c.n}`),
};

/**
 * Generate sample rows for a table.
 *
 * @param {Object} table {name, columns, foreignKeys, rows, totalRows}
 * @param {number} count
 * @param {Object} [options]
 * @param {Array<Object>} [options.tables] all tables of the model, for the keys a foreign key may take
 * @param {number} [options.seed]
 * @returns {Array<Array<string>>} values as they are typed in the data form
 */
export const generateRows = (table, count, {tables = [], seed = 2026} = {}) => {
    const n = Math.max(1, Math.min(MAX_ROWS, Math.floor(Number(count) || 0)));
    const rnd = seeded(seed + (table.rows?.length || 0));
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const between = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const existing = table.rows || [];
    // A key goes on after the largest key of the rows there are.
    const startOf = (i) => Math.max(table.totalRows || 0, ...existing.map((r) => Number(r[i]) || 0)) + 1;
    const byName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
    const fkValues = (col) => {
        const fk = (table.foreignKeys || []).find((f) => f.columns.some((c) => c.toLowerCase() === col.name.toLowerCase()));
        const ref = fk ? byName.get(String(fk.refTable).toLowerCase()) : null;
        if (!ref) {
            return null;
        }
        const ci = ref.columns.findIndex((c) => c.name.toLowerCase() === String(fk.refColumns[0] || 'id').toLowerCase());
        const values = (ref.rows || []).map((r) => r[ci]).filter((v) => v !== undefined && v !== null && v !== '');
        return values.length ? values : Array.from({length: Math.max(1, ref.totalRows || 5)}, (_, k) => String(k + 1));
    };
    const rows = [];
    for (let r = 0; r < n; r++) {
        const first = pick(FIRST);
        const last = pick(LAST);
        rows.push(table.columns.map((col, i) => {
            const fks = fkValues(col);
            if (fks) {
                return String(pick(fks));
            }
            if (col.pk && /INT/i.test(col.type)) {
                return String(startOf(i) + r);
            }
            const len = lengthOf(col.type);
            const n0 = startOf(i) + r;
            const c = {
                col, first, last, pick, between, n: n0,
                fit: (text) => (len > 0 ? String(text).slice(0, len) : String(text)),
                unique: (text) => (col.unique || col.pk ? `${text} ${n0}` : text),
            };
            const make = VALUES[kindOf(col, table.name)] || VALUES.text;
            return make(c);
        }));
    }
    return rows;
};

/**
 * Parse CSV text: the separator (comma, semicolon or tab) is guessed from the first line; quoted values may hold the
 * separator, quotes ("" inside quotes) and line ends.
 *
 * @param {string} text
 * @returns {{header: string[], rows: string[][]}}
 */
export const parseCsv = (text) => {
    const raw = String(text || '');
    const src = (raw.charCodeAt(0) === 0xFEFF ? raw.slice(1) : raw).replace(/\r\n?/g, '\n');
    const firstLine = src.split('\n')[0] || '';
    const counts = [',', ';', '\t'].map((sep) => [sep, firstLine.split(sep).length]);
    const sep = counts.sort((a, b) => b[1] - a[1])[0][0];
    const records = [];
    let field = '';
    let record = [];
    let quoted = false;
    for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (quoted) {
            if (ch === '"' && src[i + 1] === '"') {
                field += '"';
                i++;
            } else if (ch === '"') {
                quoted = false;
            } else {
                field += ch;
            }
        } else if (ch === '"' && field === '') {
            quoted = true;
        } else if (ch === sep) {
            record.push(field);
            field = '';
        } else if (ch === '\n') {
            record.push(field);
            records.push(record);
            record = [];
            field = '';
        } else {
            field += ch;
        }
    }
    if (field !== '' || record.length) {
        record.push(field);
        records.push(record);
    }
    const nonEmpty = records.filter((r) => r.some((v) => v.trim() !== ''));
    const [header = [], ...rows] = nonEmpty;
    return {header: header.map((h) => h.trim()), rows: rows.slice(0, MAX_ROWS)};
};

/**
 * A column name for SQL from a CSV header (letters, digits and _, not starting with a digit).
 *
 * @param {string} name
 * @param {number} i
 * @returns {string}
 */
export const sqlName = (name, i = 0) => {
    const ascii = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'dj');
    const clean = ascii.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
    return /^[a-z_]/.test(clean) ? clean : `c${i + 1}${clean ? `_${clean}` : ''}`;
};

/**
 * The SQL type that fits all values of a column.
 *
 * @param {string[]} values
 * @returns {string}
 */
export const guessType = (values) => {
    const filled = values.map((v) => String(v).trim()).filter((v) => v !== '' && v.toUpperCase() !== 'NULL');
    if (!filled.length) {
        return 'VARCHAR(50)';
    }
    if (filled.every((v) => /^-?\d{1,9}$/.test(v))) {
        return 'INT';
    }
    if (filled.every((v) => /^-?\d+([.,]\d+)?$/.test(v))) {
        const decimals = Math.max(...filled.map((v) => (v.split(/[.,]/)[1] || '').length));
        return `DECIMAL(12,${Math.min(4, Math.max(2, decimals))})`;
    }
    if (filled.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))) {
        return 'DATE';
    }
    if (filled.every((v) => /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(v))) {
        return 'DATETIME';
    }
    const longest = Math.max(...filled.map((v) => v.length));
    return longest > 255 ? 'TEXT' : `VARCHAR(${Math.max(20, Math.ceil(longest / 10) * 10)})`;
};

/**
 * A table model and its rows from CSV text: a column named id with whole unique numbers becomes the primary key.
 *
 * @param {string} name table name (from the file name)
 * @param {string} text CSV text
 * @returns {?{table: Object, rows: string[][]}} null when the file has no header and data
 */
export const csvToTable = (name, text) => {
    const {header, rows} = parseCsv(text);
    if (!header.length || !rows.length) {
        return null;
    }
    const names = [];
    header.forEach((h, i) => {
        let n = sqlName(h, i);
        while (names.includes(n)) {
            n += '_2';
        }
        names.push(n);
    });
    const columns = names.map((n, i) => {
        const values = rows.map((r) => r[i] ?? '');
        const type = guessType(values);
        const isKey = n === 'id' && type === 'INT' && new Set(values).size === values.length;
        return {name: n, type, pk: isKey, fk: false, notNull: isKey, unique: false, autoIncrement: false,
            defaultValue: null};
    });
    const decimals = columns.map((c) => /^DECIMAL/.test(c.type));
    const table = {
        name: sqlName(name.replace(/\.[^.]*$/, '')) || 'imported',
        locked: false,
        source: 'editor',
        columns,
        primaryKey: columns.filter((c) => c.pk).map((c) => c.name),
        uniqueKeys: [],
        foreignKeys: [],
        rows: [],
        totalRows: 0,
        warnings: [],
    };
    // Decimal commas become points, as SQL writes them.
    const fixed = rows.map((r) => names.map((_, i) => {
        const v = String(r[i] ?? '').trim();
        return decimals[i] ? v.replace(',', '.') : v;
    }));
    return {table, rows: fixed};
};
