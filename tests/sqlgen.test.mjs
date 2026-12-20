// This file is part of Moodle - http://moodle.org/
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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Unit tests for tiny_codelab/sqlgen (sample rows from the columns, tables from CSV files).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateRows, kindOf, parseCsv, guessType, csvToTable, sqlName} from '../amd/src/sqlgen.js';
import {parseDdl} from '../amd/src/sqlddl-lazy.js';

const model = parseDdl(`CREATE TABLE city (id INT PRIMARY KEY, name VARCHAR(40));
INSERT INTO city VALUES (7, 'Beograd'), (9, 'Nis');
CREATE TABLE student (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(30) NOT NULL,
    last_name VARCHAR(30),
    email VARCHAR(80) UNIQUE,
    born DATE,
    grade INT,
    city_id INT,
    FOREIGN KEY (city_id) REFERENCES city (id)
);
INSERT INTO student (id, first_name, last_name, email, born, grade, city_id)
    VALUES (1, 'Ana', 'Ilic', 'ana@example.com', '2010-01-02', 5, 7);`);

test('the kind of a column from its name, type and table', () => {
    assert.equal(kindOf({name: 'prezime', type: 'VARCHAR(30)'}), 'last');
    assert.equal(kindOf({name: 'name', type: 'VARCHAR(30)'}, 'product'), 'product');
    assert.equal(kindOf({name: 'name', type: 'VARCHAR(30)'}, 'member'), 'person');
    assert.equal(kindOf({name: 'created', type: 'DATETIME'}), 'datetime');
    assert.equal(kindOf({name: 'active', type: 'BOOLEAN'}), 'bool');
    assert.equal(kindOf({name: 'cena', type: 'DECIMAL(8,2)'}), 'money');
});

test('generated rows: keys go on, foreign keys take existing keys, values fit their columns', () => {
    const student = model.tables.find((t) => t.name === 'student');
    const rows = generateRows(student, 20, {tables: model.tables});
    assert.equal(rows.length, 20);
    rows.forEach((r, i) => {
        assert.equal(r[0], String(i + 2), 'id after the existing row');
        assert.ok(r[1].length <= 30);
        assert.match(r[3], /^[a-z]+\.[a-z]+\d+@example\.com$/);
        assert.match(r[4], /^20\d\d-\d\d-\d\d$/);
        assert.ok(['1', '2', '3', '4', '5'].includes(r[5]), r[5]);
        assert.ok(['7', '9'].includes(r[6]), r[6]);
    });
    // E-mails are unique; the same seed gives the same rows.
    assert.equal(new Set(rows.map((r) => r[3])).size, 20);
    assert.deepEqual(generateRows(student, 5, {tables: model.tables}), generateRows(student, 5, {tables: model.tables}));
});

test('CSV: separator, quotes, decimal commas and guessed types', () => {
    const csv = 'Ime;Prezime;Prosek;Rođen;id\n"Ana";"Ilić; mlađa";4,75;2010-01-02;1\nMarko;"Pe""tro";3,5;2009-05-06;2\n';
    const {header, rows} = parseCsv(csv);
    assert.deepEqual(header, ['Ime', 'Prezime', 'Prosek', 'Rođen', 'id']);
    assert.deepEqual(rows[0], ['Ana', 'Ilić; mlađa', '4,75', '2010-01-02', '1']);
    assert.equal(rows[1][1], 'Pe"tro');
    assert.equal(guessType(['1', '2']), 'INT');
    assert.equal(guessType(['4,75', '3,5']), 'DECIMAL(12,2)');
    assert.equal(guessType(['2010-01-02']), 'DATE');
    assert.equal(guessType(['abc']), 'VARCHAR(20)');
    assert.equal(sqlName('Rođen'), 'rodjen');
    assert.equal(sqlName('1st place', 3), 'c4_1st_place');
    const made = csvToTable('Učenici 2026.csv', csv);
    assert.equal(made.table.name, 'ucenici_2026');
    assert.deepEqual(made.table.columns.map((c) => `${c.name} ${c.type}`),
        ['ime VARCHAR(20)', 'prezime VARCHAR(20)', 'prosek DECIMAL(12,2)', 'rodjen DATE', 'id INT']);
    assert.deepEqual(made.table.primaryKey, ['id']);
    assert.equal(made.rows[0][2], '4.75');
    assert.equal(csvToTable('x.csv', 'only,header\n'), null);
});
