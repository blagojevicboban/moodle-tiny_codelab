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
 * The plan of a SELECT: MariaDB's ANALYZE runs the query and tells for each table how it was read (every row, a whole
 * index or through an index), how many rows were expected and read, and whether rows were sorted or a temporary table
 * was built; each line is explained in words, with a tip when a large table is read row by row.
 *
 * @module     tiny_codelab/sqlplan
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import Notification from 'core/notification';
import {component} from './common';
import {lastSelect} from './sqlstep';
import {run} from './runner';

/** Rows read row by row from which the tip about indexes is shown. */
export const TIP_ROWS = 1000;

/** Ways to read a table through an index. */
const KEY_TYPES = ['system', 'const', 'eq_ref', 'ref', 'ref_or_null', 'range', 'index_merge', 'fulltext', 'unique_subquery',
    'index_subquery'];

/**
 * The script that analyses the last SELECT of the code.
 *
 * @param {string} code
 * @returns {?string} null when the code has no SELECT
 */
export const planScript = (code) => {
    const found = lastSelect(code);
    if (!found) {
        return null;
    }
    return [found.before ? `${found.before.replace(/;?\s*$/, '')};` : '', `ANALYZE ${found.query.replace(/;\s*$/, '')};`]
        .filter(Boolean).join('\n');
};

/**
 * The rows of the last result table of mariadb --table, as objects by column name.
 *
 * @param {string} output
 * @returns {Array<Object<string, string>>}
 */
export const parsePlan = (output) => {
    const lines = String(output || '').replace(/\r\n?/g, '\n').split('\n');
    let header = null;
    let rows = [];
    // A table is: border, header, border, rows, border; the next table may follow at once.
    let state = 'none';
    const cells = (line) => line.slice(1, -1).split('|').map((c) => c.trim());
    for (const line of lines) {
        if (/^\+[-+]+\+$/.test(line)) {
            state = {header: 'header', headed: 'rows', rows: 'none'}[state] || 'header';
            continue;
        }
        if (!line.startsWith('|')) {
            state = 'none';
            continue;
        }
        if (state === 'header') {
            header = cells(line);
            rows = [];
            state = 'headed';
        } else if (state === 'rows' && header) {
            const values = cells(line);
            rows.push(Object.fromEntries(header.map((h, i) => [h, values[i] ?? ''])));
        }
    }
    return rows;
};

/**
 * Explanations of a plan: keys of strings with their values.
 *
 * @param {Array<Object<string, string>>} plan
 * @returns {{lines: Array<{key: string, a: Object}>, tip: boolean}}
 */
export const explainPlan = (plan) => {
    const lines = [];
    let tip = false;
    for (const row of plan) {
        const table = row.table || '?';
        const type = row.type || '';
        if (type === 'ALL') {
            lines.push({key: 'sqlplan_all', a: {table}});
            if (Number(row.r_rows || row.rows || 0) >= TIP_ROWS) {
                tip = true;
            }
        } else if (type === 'index') {
            lines.push({key: 'sqlplan_index', a: {table, key: row.key || ''}});
        } else if (KEY_TYPES.includes(type)) {
            lines.push({key: 'sqlplan_key', a: {table, key: row.key || ''}});
        }
        if (row.rows || row.r_rows) {
            lines.push({key: 'sqlplan_rows', a: {table, rows: row.rows || '?', rrows: row.r_rows || '?'}});
        }
        const extra = row.Extra || '';
        if (/Using filesort/i.test(extra)) {
            lines.push({key: 'sqlplan_filesort', a: {table}});
        }
        if (/Using temporary/i.test(extra)) {
            lines.push({key: 'sqlplan_temporary', a: {table}});
        }
    }
    return {lines, tip};
};

/**
 * Analyse the last SELECT of the code on the runner and show its plan in a panel.
 *
 * @param {HTMLElement} panel
 * @param {Object} options
 * @param {string} options.code
 * @param {string} [options.setup]
 * @param {number} [options.contextid]
 * @returns {Promise<void>}
 */
export const showSqlPlan = async(panel, {code, setup = '', contextid}) => {
    const keys = ['sqlplan_title', 'sqlplan_noselect', 'sqlplan_tip', 'sqlstep_running'];
    const values = await getStrings(keys.map((key) => ({key, component})));
    const s = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    const render = async(context) => {
        const {html, js} = await Templates.renderForPromise('tiny_codelab/sqlplan', {title: s.sqlplan_title, ...context});
        Templates.replaceNodeContents(panel, html, js);
    };
    const script = planScript(code);
    if (!script) {
        await render({message: s.sqlplan_noselect});
        return;
    }
    await render({message: s.sqlstep_running});
    try {
        const result = await run('mysql', [setup.trim(), script].filter(Boolean).join('\n'), '', contextid);
        const plan = parsePlan(result.stdout);
        const {lines, tip} = explainPlan(plan);
        const texts = await getStrings(lines.map((l) => ({key: l.key, component, param: l.a})));
        // The plan table is the last table of the output.
        const output = String(result.stdout || '');
        const start = output.lastIndexOf('\n+', output.lastIndexOf('| id'));
        await render({
            plan: plan.length ? output.slice(start + 1).trim() : '',
            lines: texts.map((text) => ({text})),
            tip: tip ? s.sqlplan_tip : '',
            error: `${result.stderr || ''}${result.cmpinfo || ''}`.trim(),
        });
    } catch (e) {
        Notification.exception(e);
    }
};
