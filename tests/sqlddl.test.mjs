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
 * Unit tests for tiny_codelab/sqlddl (tokenizer, parser, generator, surgical edits, joins, linter).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    tokenizeSql,
    splitStatements,
    parseDdl,
    generateCreateTable,
    applyTableUpdate,
    applyTableCreate,
    applyTableDelete,
    replaceTableInserts,
    extractQueryJoins,
    lintSchema,
    parseLayoutMap,
    serializeLayoutMap,
    stripLayoutComments,
} from '../amd/src/sqlddl-lazy.js';

test('tokenizer handles semicolons inside strings, escaped quotes and comments', () => {
    const sql = `-- comment with ; semicolon\nINSERT INTO t VALUES (1, 'a; b''c', "x;y"); /* block ; */ SELECT 1;`;
    const {tokens, unclosedQuote, unclosedComment} = tokenizeSql(sql);
    assert.equal(unclosedQuote, false);
    assert.equal(unclosedComment, false);
    const stmts = splitStatements(sql, tokens);
    assert.equal(stmts.length, 2);
    assert.ok(stmts[0].raw.includes("'a; b''c'"));
    assert.equal(stmts[1].raw, 'SELECT 1;');
});

test('parseDdl parses composite PK, composite FK, AUTO_INCREMENT, UNIQUE, DEFAULT and ON DELETE/UPDATE', () => {
    const sql = `
        CREATE TABLE student (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(120) NOT NULL UNIQUE,
            status VARCHAR(20) DEFAULT 'active'
        );
        CREATE TABLE course (
            id INT PRIMARY KEY,
            title VARCHAR(80) NOT NULL
        );
        CREATE TABLE enrollment (
            student_id INT NOT NULL,
            course_id INT NOT NULL,
            grade INT,
            PRIMARY KEY (student_id, course_id),
            CONSTRAINT fk_enr_student FOREIGN KEY (student_id) REFERENCES student (id) ON DELETE CASCADE ON UPDATE RESTRICT,
            FOREIGN KEY (course_id) REFERENCES course (id) ON DELETE SET NULL
        );
    `;
    const model = parseDdl(sql, {lockSetup: false});
    assert.equal(model.hasSyntaxError, false);
    assert.equal(model.tables.length, 3);

    const [student, , enrollment] = model.tables;
    assert.equal(student.columns[0].autoIncrement, true);
    assert.equal(student.columns[1].unique, true);
    assert.equal(student.columns[2].defaultValue, "'active'");

    assert.deepEqual(enrollment.primaryKey, ['student_id', 'course_id']);
    assert.equal(enrollment.columns[0].pk, true);
    assert.equal(enrollment.columns[0].fk, true);
    assert.equal(enrollment.foreignKeys.length, 2);
    assert.equal(enrollment.foreignKeys[0].onDelete, 'CASCADE');
    assert.equal(enrollment.foreignKeys[0].onUpdate, 'RESTRICT');
    assert.equal(enrollment.foreignKeys[1].onDelete, 'SET NULL');
});

test('parseDdl handles ALTER TABLE and DROP TABLE on mutable tables', () => {
    const sql = `
        CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(50));
        CREATE TABLE book (id INT PRIMARY KEY, title VARCHAR(80));
        ALTER TABLE book ADD COLUMN author_id INT NOT NULL;
        ALTER TABLE book ADD CONSTRAINT fk_book_author FOREIGN KEY (author_id) REFERENCES author (id) ON DELETE CASCADE;
        CREATE TABLE temp_tbl (x INT);
        DROP TABLE IF EXISTS temp_tbl;
    `;
    const model = parseDdl(sql, {lockSetup: false});
    assert.equal(model.tables.length, 2);
    const book = model.tables[1];
    assert.equal(book.columns.length, 3);
    assert.equal(book.columns[2].name, 'author_id');
    assert.equal(book.columns[2].fk, true);
    assert.equal(book.foreignKeys[0].refTable, 'author');
});

test('locked setup tables ignore ALTER/DROP from editor and record warnings', () => {
    const setup = 'CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(60));';
    const editor = `
        ALTER TABLE author DROP COLUMN name;
        DROP TABLE author;
        CREATE TABLE book (id INT PRIMARY KEY, author_id INT, FOREIGN KEY (author_id) REFERENCES author(id));
    `;
    const model = parseDdl(editor, {setup, lockSetup: true});
    assert.equal(model.tables.length, 2);
    assert.equal(model.tables[0].locked, true);
    assert.equal(model.tables[0].columns.length, 2);
    assert.equal(model.tables[0].warnings.length, 2);
    assert.equal(model.tables[0].warnings[0].code, 'locked_alter');
    assert.equal(model.tables[0].warnings[1].code, 'locked_drop');
    assert.equal(model.tables[1].locked, false);
});

test('unfinished SQL sets hasSyntaxError without crashing', () => {
    const model = parseDdl("CREATE TABLE broken (id INT, name VARCHAR(20", {lockSetup: false});
    assert.equal(model.hasSyntaxError, true);
    assert.ok(model.errors.length > 0);
});

test('surgical applyTableUpdate, applyTableCreate and applyTableDelete preserve comments, INSERT and SELECT byte-for-byte', () => {
    const header = '-- Header comment\n';
    const footer = "\n\n-- Sample data\nINSERT INTO author VALUES (1, 'Ivo');\nSELECT * FROM author WHERE name = 'A;B';\n";
    const original = `${header}CREATE TABLE author (\n    id INT PRIMARY KEY,\n    name VARCHAR(60)\n);${footer}`;

    // Update author table: add country column.
    const model = parseDdl(original, {lockSetup: false});
    const author = model.tables[0];
    author.columns.push({name: 'country', type: 'VARCHAR(40)', pk: false, fk: false, notNull: false, unique: false,
        autoIncrement: false, defaultValue: null});
    const updated = applyTableUpdate(original, 'author', author);
    assert.ok(updated.sql.startsWith(header));
    assert.ok(updated.sql.endsWith(footer));
    assert.ok(updated.sql.includes('country VARCHAR(40)'));

    // Add book table: inserted after author DDL, before INSERT/SELECT.
    const newTable = {
        name: 'book',
        columns: [
            {name: 'id', type: 'INT', pk: true, fk: false, notNull: true, unique: false, autoIncrement: true, defaultValue: null},
            {name: 'author_id', type: 'INT', pk: false, fk: true, notNull: true, unique: false, autoIncrement: false,
                defaultValue: null},
        ],
        primaryKey: ['id'],
        uniqueKeys: [],
        foreignKeys: [{columns: ['author_id'], refTable: 'author', refColumns: ['id'], onDelete: 'CASCADE', onUpdate: ''}],
    };
    const created = applyTableCreate(updated.sql, newTable);
    assert.ok(created.sql.indexOf('CREATE TABLE book') < created.sql.indexOf('-- Sample data'));
    assert.ok(created.sql.endsWith(footer));

    // Delete book table: returns to exact updated.sql.
    const deleted = applyTableDelete(created.sql, 'book');
    assert.equal(parseDdl(deleted.sql, {lockSetup: false}).tables.length, 1);
    assert.ok(deleted.sql.endsWith(footer));
});

test('generateCreateTable handles composite PK and round-trips cleanly', () => {
    const table = {
        name: 'order_item',
        columns: [
            {name: 'order_id', type: 'INT', pk: true, fk: true, notNull: true, unique: false, autoIncrement: false,
                defaultValue: null},
            {name: 'product_id', type: 'INT', pk: true, fk: true, notNull: true, unique: false, autoIncrement: false,
                defaultValue: null},
            {name: 'qty', type: 'INT', pk: false, fk: false, notNull: true, unique: false, autoIncrement: false,
                defaultValue: '1'},
        ],
        primaryKey: ['order_id', 'product_id'],
        uniqueKeys: [],
        foreignKeys: [
            {columns: ['order_id'], refTable: 'orders', refColumns: ['id'], onDelete: 'CASCADE', onUpdate: ''},
        ],
    };
    const ddl = generateCreateTable(table);
    assert.ok(ddl.includes('PRIMARY KEY (order_id, product_id)'));
    const reparsed = parseDdl(ddl, {lockSetup: false});
    assert.deepEqual(reparsed.tables[0].primaryKey, ['order_id', 'product_id']);
    assert.equal(reparsed.tables[0].columns[2].defaultValue, '1');
});

test('replaceTableInserts replaces existing INSERT statements and preserves other SQL', () => {
    const sql = `CREATE TABLE t (id INT PRIMARY KEY, name VARCHAR(20));\nINSERT INTO t VALUES (1, 'old');\nSELECT * FROM t;\n`;
    const {tables} = parseDdl(sql, {lockSetup: false});
    const next = replaceTableInserts(sql, tables[0], [['1', 'Ana'], ['2', "O'Neil"]]);
    assert.ok(next.includes("INSERT INTO t (id, name) VALUES"));
    assert.ok(next.includes("(1, 'Ana')"));
    assert.ok(next.includes("(2, 'O''Neil')"));
    assert.ok(next.includes('SELECT * FROM t;'));
});

test('extractQueryJoins finds tables, aliases, columns and JOIN edges', () => {
    const setup = `
        CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(50));
        CREATE TABLE book (id INT PRIMARY KEY, author_id INT, title VARCHAR(80));
    `;
    const {tables} = parseDdl('', {setup});
    const query = 'SELECT a.name, b.title FROM author a INNER JOIN book b ON a.id = b.author_id WHERE b.id > 2;';
    const res = extractQueryJoins(query, tables);
    assert.equal(res.tables.has('author'), true);
    assert.equal(res.tables.has('book'), true);
    assert.equal(res.columns.has('author.name'), true);
    assert.equal(res.columns.has('book.author_id'), true);
    assert.equal(res.joins.length, 1);
    assert.deepEqual(res.joins[0], {leftTable: 'author', leftCol: 'id', rightTable: 'book', rightCol: 'author_id'});
});

test('lintSchema reports missing PK, FK type mismatch, VARCHAR without length, circular FK and INSERT mismatch', () => {
    const sql = `
        CREATE TABLE a (id INT PRIMARY KEY, b_id VARCHAR(10), note VARCHAR, FOREIGN KEY (b_id) REFERENCES b(id));
        CREATE TABLE b (id INT PRIMARY KEY, a_id INT, FOREIGN KEY (a_id) REFERENCES a(id));
        CREATE TABLE nopk (x INT);
        INSERT INTO nopk VALUES (1, 2);
    `;
    const model = parseDdl(sql, {lockSetup: false});
    const codes = lintSchema(model).map((w) => w.code);
    assert.ok(codes.includes('missing_pk'));
    assert.ok(codes.includes('fk_type_mismatch'));
    assert.ok(codes.includes('varchar_no_length'));
    assert.ok(codes.includes('circular_fk'));
    assert.ok(codes.includes('insert_mismatch'));
});

test('layout map helpers parse, serialize and strip layout comments', () => {
    const raw = '-- @er-layout author:10,20;book:300,45\nSELECT 1;';
    const map = parseLayoutMap(raw);
    assert.deepEqual(map, {author: {x: 10, y: 20}, book: {x: 300, y: 45}});
    assert.equal(serializeLayoutMap(map), 'author:10,20;book:300,45');
    assert.equal(stripLayoutComments(raw), 'SELECT 1;');
});

test('DELIMITER keeps a trigger body whole; views, triggers and routines are in the model', async() => {
    const {parseDdl: parse} = await import('../amd/src/sqlddl-lazy.js');
    const sql = `CREATE TABLE book (id INT PRIMARY KEY, title VARCHAR(60), author_id INT);
CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(60));
CREATE VIEW book_list AS SELECT b.title, a.name AS author FROM book b JOIN author a ON a.id = b.author_id;
DELIMITER //
CREATE TRIGGER book_title BEFORE INSERT ON book FOR EACH ROW
BEGIN
    SET NEW.title = TRIM(NEW.title);
END//
CREATE PROCEDURE count_books(OUT n INT)
BEGIN
    SELECT COUNT(*) INTO n FROM book;
END//
DELIMITER ;
INSERT INTO book VALUES (1, 'Seobe', 1);`;
    const model = parse(sql);
    assert.equal(model.hasSyntaxError, false);
    assert.deepEqual(model.tables.map((t) => t.name), ['book', 'author']);
    assert.deepEqual(model.views.map((v) => [v.name, v.columns, v.tables]),
        [['book_list', ['title', 'author'], ['book', 'author']]]);
    assert.deepEqual(model.triggers.map((t) => [t.name, t.table, t.timing, t.event]),
        [['book_title', 'book', 'BEFORE', 'INSERT']]);
    assert.deepEqual(model.routines.map((r) => [r.kind, r.name]), [['procedure', 'count_books']]);
    // The INSERT after DELIMITER ; is a statement of its own.
    assert.equal(model.inserts.length, 1);
    const dropped = parse(`${sql}\nDROP VIEW book_list;\nDROP TRIGGER IF EXISTS book_title;`);
    assert.equal(dropped.views.length, 0);
    assert.equal(dropped.triggers.length, 0);
});
