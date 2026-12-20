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
 * Unit tests for tiny_codelab/erdiagram pure helpers (auto-layout, cardinality, aria labels).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDdl} from '../amd/src/sqlddl-lazy.js';
import {computeAutoLayout, relationCardinality, tableAriaLabel} from '../amd/src/erdiagram.js';

test('computeAutoLayout places parent tables to the left of child tables', () => {
    const sql = `
        CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(60));
        CREATE TABLE book (id INT PRIMARY KEY, author_id INT NOT NULL, FOREIGN KEY (author_id) REFERENCES author(id));
        CREATE TABLE review (id INT PRIMARY KEY, book_id INT NOT NULL, FOREIGN KEY (book_id) REFERENCES book(id));
    `;
    const {tables} = parseDdl(sql, {lockSetup: false});
    const pos = computeAutoLayout(tables);
    assert.ok(pos.author.x < pos.book.x);
    assert.ok(pos.book.x < pos.review.x);
});

test('relationCardinality distinguishes 1:1, 1:N and 0..N', () => {
    const sql = `
        CREATE TABLE user (id INT PRIMARY KEY);
        CREATE TABLE profile (id INT PRIMARY KEY, user_id INT UNIQUE, FOREIGN KEY (user_id) REFERENCES user(id));
        CREATE TABLE post (id INT PRIMARY KEY, user_id INT NOT NULL, editor_id INT,
            FOREIGN KEY (user_id) REFERENCES user(id),
            FOREIGN KEY (editor_id) REFERENCES user(id));
    `;
    const {tables} = parseDdl(sql, {lockSetup: false});
    const profile = tables[1];
    const post = tables[2];
    assert.equal(relationCardinality(profile, profile.foreignKeys[0]), '1:1');
    assert.equal(relationCardinality(post, post.foreignKeys[0]), '1:N');
    assert.equal(relationCardinality(post, post.foreignKeys[1]), '0..N');
});

test('tableAriaLabel describes table name, columns, PK/FK and locked status', () => {
    const {tables} = parseDdl('', {setup: 'CREATE TABLE author (id INT PRIMARY KEY, name VARCHAR(60));', lockSetup: true});
    const label = tableAriaLabel(tables[0], {erariatable: '{$a->name}: {$a->cols}', erarialocked: 'locked'});
    assert.ok(label.includes('author'));
    assert.ok(label.includes('id INT (PK)'));
    assert.ok(label.includes('locked'));
});
