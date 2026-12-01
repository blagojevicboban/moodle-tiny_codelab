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
 * Unit tests for tiny_codelab/sqlstep (a SELECT step by step). The output samples are real output of
 * mariadb --table (MariaDB 11.4), as the CodeLab runner returns it from a batch run.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSteps, stepScript, splitStepOutput, rowCount, PREVIEW_ROWS} from '../amd/src/sqlstep.js';

const QUERY = `CREATE TABLE extra (id INT);
-- the query
SELECT a.name, COUNT(*) AS books
FROM book b JOIN author a ON a.id = b.author_id
WHERE b.year > (SELECT MIN(year) FROM book)
GROUP BY a.name
HAVING books > 1
ORDER BY books DESC
LIMIT 3;`;

test('the steps of a full SELECT in the logical order', () => {
    const {before, steps, problem} = buildSteps(QUERY);
    assert.equal(problem, null);
    assert.equal(before, 'CREATE TABLE extra (id INT);\n-- the query');
    assert.deepEqual(steps.map((s) => s.key), ['from', 'where', 'group', 'having', 'order', 'limit']);
    assert.equal(steps[0].query, `SELECT *\nFROM book b JOIN author a ON a.id = b.author_id\nLIMIT ${PREVIEW_ROWS}`);
    // The subquery in WHERE stays whole: its SELECT and FROM are not clauses of the main query.
    assert.ok(steps[1].query.includes('WHERE b.year > (SELECT MIN(year) FROM book)'));
    assert.ok(steps[2].query.startsWith('SELECT a.name, COUNT(*) AS rows_in_group'));
    assert.ok(steps[3].query.includes('HAVING books > 1'));
    assert.ok(steps[3].query.startsWith('SELECT a.name, COUNT(*) AS books'));
    assert.ok(steps[4].query.endsWith('ORDER BY books DESC'));
    assert.ok(steps[5].query.startsWith('SELECT a.name') && steps[5].query.endsWith('LIMIT 3'));
});

test('a simple SELECT has FROM and SELECT only', () => {
    const {steps} = buildSteps('SELECT title FROM book');
    assert.deepEqual(steps.map((s) => s.key), ['from', 'select']);
});

test('no SELECT, UNION and WITH are reported', () => {
    assert.equal(buildSteps('CREATE TABLE t (id INT);').problem, 'noselect');
    assert.equal(buildSteps('SELECT 1 UNION SELECT 2').problem, 'union');
    assert.equal(buildSteps('WITH x AS (SELECT 1) SELECT * FROM x').problem, 'union');
    assert.equal(buildSteps('SELECT NOW()').problem, 'noselect');
});

test('the script has a marker before each step', () => {
    const script = stepScript('CREATE TABLE t (id INT)', [{query: 'SELECT * FROM t'}, {query: 'SELECT id FROM t'}]);
    assert.equal(script, "CREATE TABLE t (id INT);\nSELECT 'CODELAB-STEP-1' AS codelab_step;\nSELECT * FROM t;\n" +
        "SELECT 'CODELAB-STEP-2' AS codelab_step;\nSELECT id FROM t;");
});

const OUTPUT = `+----------------+
| codelab_step   |
+----------------+
| CODELAB-STEP-1 |
+----------------+
+----+-------+
| id | title |
+----+-------+
|  1 | A     |
|  2 | B     |
+----+-------+
+----------------+
| codelab_step   |
+----------------+
| CODELAB-STEP-2 |
+----------------+
+----------------+
| codelab_step   |
+----------------+
| CODELAB-STEP-3 |
+----------------+
+-------+
| title |
+-------+
| B     |
+-------+
`;

test('the output is cut at the markers; an empty result and a step that did not run', () => {
    const parts = splitStepOutput(OUTPUT, 4);
    assert.equal(parts[0], '+----+-------+\n| id | title |\n+----+-------+\n|  1 | A     |\n|  2 | B     |\n+----+-------+');
    assert.equal(parts[1], '');
    assert.equal(parts[2], '+-------+\n| title |\n+-------+\n| B     |\n+-------+');
    assert.equal(parts[3], null);
    assert.equal(rowCount(parts[0]), 2);
    assert.equal(rowCount(parts[1]), 0);
    assert.equal(rowCount(parts[2]), 1);
});
