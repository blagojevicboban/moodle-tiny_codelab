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
 * Unit tests for tiny_codelab/sqlcomplete (SQL typing help that knows the tables of the setup and of the code).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {sqlCompletions, statementTables} from '../amd/src/sqlcomplete-lazy.js';
import {tokenizeSql} from '../amd/src/sqlddl-lazy.js';

const SETUP = `CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(80));
CREATE TABLE book (id INT PRIMARY KEY, title VARCHAR(120), author_id INT,
    FOREIGN KEY (author_id) REFERENCES author (id));`;

/** Completions with the cursor at the | of the text. */
const at = (textWithBar, setup = SETUP) => {
    const offset = textWithBar.indexOf('|');
    return sqlCompletions({text: textWithBar.replace('|', ''), offset, setup});
};
const labels = (items, kind) => items.filter((i) => !kind || i.kind === kind).map((i) => i.label);

test('after alias. only the columns of that table', () => {
    const items = at('SELECT b.| FROM book b JOIN author a ON a.id = b.author_id');
    assert.deepEqual(labels(items), ['id', 'title', 'author_id']);
    assert.ok(items.every((i) => i.kind === 'column'));
    assert.deepEqual(labels(at('SELECT a.na| FROM book b JOIN author AS a ON a.id = b.author_id')), ['id', 'name']);
});

test('after table name. the columns of the table, also without an alias', () => {
    assert.deepEqual(labels(at('SELECT author.| FROM author')), ['id', 'name']);
    assert.deepEqual(at('SELECT nothing.| FROM author'), []);
});

test('after FROM, JOIN, INTO, UPDATE and REFERENCES only tables', () => {
    for (const text of ['SELECT * FROM |', 'SELECT * FROM book b JOIN |', 'INSERT INTO |', 'UPDATE |',
        'SELECT * FROM book, |']) {
        assert.deepEqual(labels(at(text)).sort(), ['author', 'book'], text);
    }
});

test('tables created in the code count too', () => {
    const items = at('CREATE TABLE loan (id INT PRIMARY KEY, book_id INT);\nSELECT * FROM |');
    assert.deepEqual(labels(items).sort(), ['author', 'book', 'loan']);
});

test('elsewhere: the columns of the tables of the statement first, then tables, functions and keywords', () => {
    const items = at('SELECT | FROM book');
    assert.equal(items[0].kind, 'column');
    assert.deepEqual(labels(items.filter((i) => i.sortText.startsWith('1'))), ['id', 'title', 'author_id']);
    assert.ok(labels(items, 'function').includes('COUNT'));
    assert.ok(labels(items, 'keyword').includes('GROUP BY'));
    const count = items.find((i) => i.label === 'COUNT');
    assert.equal(count.snippet, true);
    assert.equal(count.detail, 'COUNT(expr)');
});

test('the statement is the one around the cursor', () => {
    const items = at('SELECT * FROM author;\nSELECT | FROM book;');
    assert.deepEqual(labels(items.filter((i) => i.sortText.startsWith('1'))), ['id', 'title', 'author_id']);
});

test('statementTables finds tables and aliases', () => {
    const {tokens} = tokenizeSql('SELECT * FROM book AS b, loan LEFT JOIN author a ON a.id = b.author_id WHERE b.id = 1');
    const map = statementTables(tokens);
    assert.equal(map.get('b'), 'book');
    assert.equal(map.get('a'), 'author');
    assert.equal(map.get('loan'), 'loan');
    assert.equal(map.has('where'), false);
});

test('broken SQL does not stop the help', () => {
    const items = at('SELECT b.| FROM book b WHERE (', 'CREATE TABLE book (id INT');
    assert.ok(Array.isArray(items));
});
