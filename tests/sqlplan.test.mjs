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
 * Unit tests for tiny_codelab/sqlplan (the plan of a SELECT from ANALYZE) and tiny_codelab/sqltxn. The plan samples are
 * real output of mariadb --table (MariaDB 11.4) on a table of 100000 rows, without and with an index.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {planScript, parsePlan, explainPlan} from '../amd/src/sqlplan.js';
import {firstTable} from '../amd/src/sqltxn.js';

const HEAD = '+------+-------------+-------+------+---------------+---------+---------+-------+-------+-----------+----------+------------+-------------+\n' +
    '| id   | select_type | table | type | possible_keys | key     | key_len | ref   | rows  | r_rows    | filtered | r_filtered | Extra       |\n' +
    '+------+-------------+-------+------+---------------+---------+---------+-------+-------+-----------+----------+------------+-------------+\n';
const FULL = HEAD +
    '|    1 | SIMPLE      | m     | ALL  | NULL          | NULL    | NULL    | NULL  | 99756 | 100000.00 |   100.00 |       1.00 | Using where |\n' +
    '+------+-------------+-------+------+---------------+---------+---------+-------+-------+-----------+----------+------------+-------------+\n';
const INDEXED = HEAD +
    '|    1 | SIMPLE      | m     | ref  | ix_city       | ix_city | 9       | const | 1000  | 1000.00   |   100.00 |     100.00 |             |\n' +
    '+------+-------------+-------+------+---------------+---------+---------+-------+-------+-----------+----------+------------+-------------+\n';

test('the plan script analyses the last SELECT after the code before it', () => {
    assert.equal(planScript('CREATE INDEX ix ON m (city);\nSELECT * FROM m WHERE city = 7;'),
        'CREATE INDEX ix ON m (city);\nANALYZE SELECT * FROM m WHERE city = 7;');
    assert.equal(planScript('INSERT INTO m VALUES (1);'), null);
});

test('a full read of a large table: every row, and the tip about indexes', () => {
    const plan = parsePlan(`+----+\n| n  |\n+----+\n|  1 |\n+----+\n${FULL}`);
    assert.equal(plan.length, 1);
    assert.equal(plan[0].type, 'ALL');
    assert.equal(plan[0].r_rows, '100000.00');
    const {lines, tip} = explainPlan(plan);
    assert.deepEqual(lines.map((l) => l.key), ['sqlplan_all', 'sqlplan_rows']);
    assert.equal(tip, true);
});

test('with an index: the rows are found through it, no tip', () => {
    const {lines, tip} = explainPlan(parsePlan(INDEXED));
    assert.deepEqual(lines.map((l) => l.key), ['sqlplan_key', 'sqlplan_rows']);
    assert.deepEqual(lines[0].a, {table: 'm', key: 'ix_city'});
    assert.equal(tip, false);
});

test('sorting and temporary tables are explained', () => {
    const {lines} = explainPlan([{table: 'b', type: 'ALL', rows: '5', r_rows: '5.00',
        Extra: 'Using temporary; Using filesort'}]);
    assert.deepEqual(lines.map((l) => l.key), ['sqlplan_all', 'sqlplan_rows', 'sqlplan_filesort', 'sqlplan_temporary']);
});

test('the first table of the setup for the example of pane B', () => {
    assert.equal(firstTable('-- data\nCREATE TABLE IF NOT EXISTS `book` (id INT);\nCREATE TABLE x (id INT);'), 'book');
    assert.equal(firstTable(''), '');
});
