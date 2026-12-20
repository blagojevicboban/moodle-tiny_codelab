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
 * Unit tests for tiny_codelab/sqlhint (explanations of MariaDB errors). The messages are real MariaDB 11.4 output of
 * the mariadb client in batch mode, as the CodeLab runner shows it.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SQL_ERRORS, parseSqlErrors, hasSqlError} from '../amd/src/sqlhint-lazy.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const SAMPLES = [
    ['unknown_column', 'tytle', "ERROR 1054 (42S22) at line 1: Unknown column 'tytle' in 'SELECT'"],
    ['no_table', 'bok', "ERROR 1146 (42S02) at line 2: Table 'cl_1a2b3c4d5e6f7a8b.bok' doesn't exist"],
    ['syntax', 'FROM book', "ERROR 1064 (42000) at line 1: You have an error in your SQL syntax; check the manual that " +
        "corresponds to your MariaDB server version for the right syntax to use near 'FROM book' at line 1"],
    ['fk_child', '', 'ERROR 1452 (23000) at line 5: Cannot add or update a child row: a foreign key constraint fails ' +
        '(`cl_1a`.`loan`, CONSTRAINT `loan_ibfk_1` FOREIGN KEY (`book_id`) REFERENCES `book` (`id`))'],
    ['fk_parent', '', 'ERROR 1451 (23000) at line 3: Cannot delete or update a parent row: a foreign key constraint ' +
        'fails (`cl_1a`.`loan`, CONSTRAINT `loan_ibfk_1` FOREIGN KEY (`book_id`) REFERENCES `book` (`id`))'],
    ['duplicate', '7', "ERROR 1062 (23000) at line 4: Duplicate entry '7' for key 'PRIMARY'"],
    ['null_column', 'title', "ERROR 1048 (23000) at line 2: Column 'title' cannot be null"],
    ['no_default', 'title', "ERROR 1364 (HY000) at line 2: Field 'title' doesn't have a default value"],
    ['column_count', '', "ERROR 1136 (21S01) at line 1: Column count doesn't match value count at row 1"],
    ['ambiguous', 'id', "ERROR 1052 (23000) at line 1: Column 'id' in SELECT is ambiguous"],
    ['not_unique_alias', 'b', "ERROR 1066 (42000) at line 1: Not unique table/alias: 'b'"],
    ['table_exists', 'book', "ERROR 1050 (42S01) at line 1: Table 'book' already exists"],
    ['unknown_table_drop', 'x', "ERROR 1051 (42S02) at line 1: Unknown table 'cl_1a.x'"],
    ['group_function', '', 'ERROR 1111 (HY000) at line 1: Invalid use of group function'],
    ['subquery_rows', '', 'ERROR 1242 (21000) at line 1: Subquery returns more than 1 row'],
    ['no_function', 'COUNT', "ERROR 1630 (42000) at line 1: FUNCTION cl_1a.COUNT does not exist. Check the 'Function " +
        "Name Parsing and Resolution' section in the Reference Manual"],
    ['too_long', 'name', "ERROR 1406 (22001) at line 1: Data too long for column 'name' at row 1"],
    ['fk_def', '', 'ERROR 1005 (HY000) at line 1: Can\'t create table `cl_1a`.`loan` (errno: 150 "Foreign key ' +
        'constraint is incorrectly formed")'],
];

test('each sample gives its explanation and the name it is about', () => {
    for (const [key, subject, output] of SAMPLES) {
        const hints = parseSqlErrors(output);
        assert.equal(hints.length, 1, output);
        assert.equal(hints[0].key, key, output);
        assert.equal(hints[0].subject, subject, output);
    }
});

test('the line of the error is kept; output without a known error gives nothing', () => {
    assert.equal(parseSqlErrors("ERROR 1054 (42S22) at line 7: Unknown column 'x' in 'WHERE'")[0].line, 7);
    assert.equal(parseSqlErrors('ERROR 1054 (42S22): Unknown column \'x\' in \'WHERE\'')[0].line, 0);
    assert.deepEqual(parseSqlErrors('+----+\n| id |\n+----+\n|  1 |\n+----+'), []);
    assert.deepEqual(parseSqlErrors('ERROR 9999 (HY000) at line 1: something new'), []);
    assert.equal(hasSqlError('prog.c:4:15: error: expected'), false);
});

test('the same error twice is explained once, and at most three are shown', () => {
    const same = "ERROR 1054 (42S22) at line 1: Unknown column 'x' in 'SELECT'\n".repeat(2);
    assert.equal(parseSqlErrors(same).length, 1);
    const many = SAMPLES.map(([, , output]) => output).join('\n');
    assert.equal(parseSqlErrors(many).length, 3);
});

test('every explanation has a string in every language file', () => {
    const keys = ['sqlhint_title', ...new Set(Object.values(SQL_ERRORS).map((k) => `sql_${k}`))];
    for (const lang of ['en', 'sr_lt', 'sr_cr', 'de', 'zh_cn', 'ar']) {
        const src = readFileSync(join(root, 'lang', lang, 'tiny_codelab.php'), 'utf8');
        for (const key of keys) {
            assert.ok(src.includes(`$string['${key}']`), `${lang}: ${key}`);
        }
    }
});
