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
 * Unit tests for tiny_codelab/relalg (relational algebra to SQL).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {parse, translate} from '../amd/src/relalg.js';

test('selection and projection, with symbols or words', () => {
    const sym = translate('π[title](σ[year > 1950](book))');
    assert.equal(sym.sql, 'SELECT DISTINCT title FROM (SELECT * FROM book WHERE year > 1950) AS t1;');
    assert.equal(translate('project[title](select[year > 1950](book))').sql, sym.sql);
});

test('joins and product: natural, theta, cross; joins bind before union', () => {
    assert.equal(translate('book ⋈ author').sql, 'SELECT * FROM book NATURAL JOIN author;');
    assert.equal(translate('book ⋈[book.author_id = author.id] author').sql,
        'SELECT * FROM book JOIN author ON book.author_id = author.id;');
    assert.equal(translate('a × b').sql, 'SELECT * FROM a CROSS JOIN b;');
    const tree = parse('a ∪ b ⋈ c');
    assert.equal(tree.op, 'union');
    assert.equal(tree.right.op, 'join');
});

test('set operations and rename', () => {
    assert.equal(translate('π[id](a) − π[id](b)').sql,
        '(SELECT DISTINCT id FROM a) EXCEPT (SELECT DISTINCT id FROM b);');
    assert.equal(translate('π[id](a) ∩ π[id](b)').sql,
        '(SELECT DISTINCT id FROM a) INTERSECT (SELECT DISTINCT id FROM b);');
    assert.equal(translate('a union b').sql, '(SELECT * FROM a) UNION (SELECT * FROM b);');
    assert.equal(translate('ρ[k](book)').sql, 'SELECT * FROM book AS k;');
    assert.equal(translate('σ[n > 1](a ∪ b)').sql,
        'SELECT * FROM ((SELECT * FROM a) UNION (SELECT * FROM b)) AS t1 WHERE n > 1;');
});

test('errors tell where reading stopped', () => {
    assert.match(translate('σ[x](book').error, /\) is missing at the end/);
    assert.match(translate('π(book)').error, /\[\.\.\.\] is missing/);
    assert.match(translate('book author').error, /Unexpected text at 6/);
    assert.match(translate('').error, /A relation is missing/);
});
