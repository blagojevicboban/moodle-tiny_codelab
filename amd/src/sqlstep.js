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
 * SQL step by step: one SELECT is shown in the order the database works it out (FROM and JOIN, WHERE, GROUP BY, HAVING,
 * SELECT, ORDER BY, LIMIT). Every step is a query of its own; all of them run in one batch run on the CodeLab runner with a
 * marker before each, and the output is cut at the markers into the table of each step.
 *
 * @module     tiny_codelab/sqlstep
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import Notification from 'core/notification';
import {component} from './common';
import {tokenizeSql} from './sqlddl-lazy';
import {run} from './runner';

/** Rows shown by the first steps, before GROUP BY makes the result small. */
export const PREVIEW_ROWS = 50;

/** Text of the marker before each step. */
const MARKER = 'CODELAB-STEP-';

/** Clause keywords at the top level of a SELECT. */
const CLAUSES = ['SELECT', 'FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT'];

/**
 * The statements of a script (comments left out), with their place in the text.
 *
 * @param {string} sql
 * @returns {Array<{tokens: Array<Object>, start: number, end: number}>}
 */
const statementsOf = (sql) => {
    const {tokens} = tokenizeSql(sql);
    const out = [];
    let current = [];
    let depth = 0;
    const flush = () => {
        if (current.length) {
            out.push({tokens: current, start: current[0].start, end: current[current.length - 1].end});
        }
        current = [];
    };
    for (const tok of tokens) {
        if (tok.type === 'comment') {
            continue;
        }
        if (tok.value === '(') {
            depth++;
        } else if (tok.value === ')') {
            depth = Math.max(0, depth - 1);
        } else if (tok.value === ';' && depth === 0) {
            flush();
            continue;
        }
        current.push(tok);
    }
    flush();
    return out;
};

/**
 * The last SELECT of a script and the code before it.
 *
 * @param {string} sql
 * @returns {?{before: string, query: string}}
 */
export const lastSelect = (sql) => {
    const code = String(sql || '');
    const select = [...statementsOf(code)].reverse().find((s) => s.tokens[0]?.upper === 'SELECT');
    return select ? {before: code.slice(0, select.start).trim(), query: code.slice(select.start, select.end).trim()} : null;
};

/**
 * The parts of a SELECT at the top level (outside parentheses): the text of each clause without its keyword.
 *
 * @param {string} sql the whole script
 * @param {{tokens: Array<Object>, start: number, end: number}} stmt
 * @returns {?Object<string, string>} {SELECT, FROM, WHERE, GROUP, HAVING, ORDER, LIMIT}, or null when the statement has a
 *     top-level UNION, INTERSECT or EXCEPT
 */
export const selectParts = (sql, stmt) => {
    const marks = [];
    let depth = 0;
    for (let i = 0; i < stmt.tokens.length; i++) {
        const tok = stmt.tokens[i];
        if (tok.value === '(') {
            depth++;
            continue;
        }
        if (tok.value === ')') {
            depth = Math.max(0, depth - 1);
            continue;
        }
        if (depth > 0 || tok.type !== 'word') {
            continue;
        }
        if (['UNION', 'INTERSECT', 'EXCEPT'].includes(tok.upper)) {
            return null;
        }
        if (!CLAUSES.includes(tok.upper) || marks.some((m) => m.key === tok.upper)) {
            continue;
        }
        // GROUP BY and ORDER BY: the text starts after BY.
        const by = (tok.upper === 'GROUP' || tok.upper === 'ORDER') && stmt.tokens[i + 1]?.upper === 'BY';
        if ((tok.upper === 'GROUP' || tok.upper === 'ORDER') && !by) {
            continue;
        }
        marks.push({key: tok.upper, at: tok.start, from: by ? stmt.tokens[i + 1].end : tok.end});
    }
    const parts = {};
    marks.forEach((m, i) => {
        const end = i + 1 < marks.length ? marks[i + 1].at : stmt.end;
        parts[m.key] = sql.slice(m.from, end).trim();
    });
    return parts;
};

/**
 * The steps of the last SELECT of a script.
 *
 * @param {string} sql the code of the editor
 * @returns {{before: string, steps: Array<{key: string, query: string, preview: boolean}>, problem: ?string}} before is
 *     the code before the SELECT (it runs first); problem is 'noselect' or 'union' when there are no steps
 */
export const buildSteps = (sql) => {
    const code = String(sql || '');
    const stmts = statementsOf(code);
    const select = [...stmts].reverse().find((s) => s.tokens[0]?.upper === 'SELECT');
    if (!select) {
        return {before: code, steps: [], problem: stmts.some((s) => s.tokens[0]?.upper === 'WITH') ? 'union' : 'noselect'};
    }
    const p = selectParts(code, select);
    if (!p) {
        return {before: code, steps: [], problem: 'union'};
    }
    if (!p.FROM) {
        return {before: code, steps: [], problem: 'noselect'};
    }
    const where = p.WHERE ? `\nWHERE ${p.WHERE}` : '';
    const group = p.GROUP ? `\nGROUP BY ${p.GROUP}` : '';
    const having = p.HAVING ? `\nHAVING ${p.HAVING}` : '';
    const steps = [{key: 'from', query: `SELECT *\nFROM ${p.FROM}\nLIMIT ${PREVIEW_ROWS}`, preview: true}];
    if (p.WHERE) {
        steps.push({key: 'where', query: `SELECT *\nFROM ${p.FROM}${where}\nLIMIT ${PREVIEW_ROWS}`, preview: true});
    }
    if (p.GROUP) {
        steps.push({key: 'group', query: `SELECT ${p.GROUP}, COUNT(*) AS rows_in_group\nFROM ${p.FROM}${where}${group}`,
            preview: false});
    }
    // HAVING may use the names of the SELECT list, so it is shown together with the SELECT list.
    steps.push({key: p.HAVING ? 'having' : 'select', query: `SELECT ${p.SELECT}\nFROM ${p.FROM}${where}${group}${having}`,
        preview: false});
    if (p.ORDER) {
        steps.push({key: 'order', query: `SELECT ${p.SELECT}\nFROM ${p.FROM}${where}${group}${having}\nORDER BY ${p.ORDER}`,
            preview: false});
    }
    if (p.LIMIT) {
        steps.push({key: 'limit', query: code.slice(select.start, select.end).trim(), preview: false});
    }
    return {before: code.slice(0, select.start).trim(), steps, problem: null};
};

/**
 * The script that runs all steps: the code before the SELECT, then each step after its marker.
 *
 * @param {string} before
 * @param {Array<{query: string}>} steps
 * @returns {string}
 */
export const stepScript = (before, steps) => [
    before ? `${before.replace(/;?\s*$/, '')};` : '',
    ...steps.map((s, i) => `SELECT '${MARKER}${i + 1}' AS codelab_step;\n${s.query};`),
].filter(Boolean).join('\n');

/**
 * Cut the output of the step script into the output of each step.
 *
 * @param {string} stdout
 * @param {number} count number of steps
 * @returns {Array<?string>} output of each step (the result table, or '' when the step gave no rows), null for a step
 *     that did not run
 */
export const splitStepOutput = (stdout, count) => {
    const lines = String(stdout || '').replace(/\r\n?/g, '\n').split('\n');
    const out = Array(count).fill(null);
    let current = -1;
    let skip = 0;
    for (const line of lines) {
        const m = line.match(new RegExp(`^\\|\\s*${MARKER}(\\d+)\\s*\\|$`));
        if (m) {
            current = Number(m[1]) - 1;
            if (current >= 0 && current < count) {
                out[current] = '';
            }
            // The lower border of the marker table follows.
            skip = 1;
            continue;
        }
        if (skip > 0) {
            skip--;
            continue;
        }
        if (current >= 0 && current < count) {
            out[current] += `${line}\n`;
        }
    }
    // The upper part of each marker table (border, header, border) ends the output of the step before it.
    return out.map((text) => (text === null ? null : text.replace(/\+[-+]+\+\n\|\s*codelab_step\s*\|\n\+[-+]+\+\n$/, '')
        .replace(/\n+$/, '')));
};

/**
 * Number of rows in the result tables of an output.
 *
 * @param {string} text
 * @returns {number}
 */
export const rowCount = (text) => {
    let borders = 0;
    let rows = 0;
    for (const line of String(text || '').split('\n')) {
        if (/^\+[-+]+\+$/.test(line)) {
            borders++;
        } else if (line.startsWith('|') && borders >= 2) {
            rows++;
        } else if (!line.startsWith('|')) {
            borders = 0;
        }
    }
    return rows;
};

/**
 * Run the steps of the SELECT in the code and show them in a panel.
 *
 * @param {HTMLElement} panel
 * @param {Object} options
 * @param {string} options.code the code of the editor
 * @param {string} [options.setup] hidden setup that runs first
 * @param {number} [options.contextid]
 * @returns {Promise<void>}
 */
export const showSqlSteps = async(panel, {code, setup = '', contextid}) => {
    const keys = ['sqlstep_title', 'sqlstep_running', 'sqlstep_noselect', 'sqlstep_union', 'sqlstep_notrun', 'sqlstep_rows',
        'sqlstep_preview', 'sqlstep_from', 'sqlstep_where', 'sqlstep_group', 'sqlstep_having', 'sqlstep_select',
        'sqlstep_order', 'sqlstep_limit'];
    const values = await getStrings(keys.map((key) => ({key, component})));
    const s = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    const {before, steps, problem} = buildSteps(code);
    const render = async(context) => {
        const {html, js} = await Templates.renderForPromise('tiny_codelab/sqlstep', context);
        Templates.replaceNodeContents(panel, html, js);
    };
    if (problem) {
        await render({title: s.sqlstep_title, message: s[`sqlstep_${problem}`]});
        return;
    }
    await render({title: s.sqlstep_title, message: s.sqlstep_running});
    try {
        const script = [setup.trim(), stepScript(before, steps)].filter(Boolean).join('\n');
        const result = await run('mysql', script, '', contextid);
        const outputs = splitStepOutput(result.stdout, steps.length);
        const error = `${result.stderr || ''}${result.cmpinfo || ''}`.trim();
        const firstMissing = outputs.findIndex((o) => o === null);
        await render({
            title: s.sqlstep_title,
            steps: steps.map((step, i) => ({
                num: i + 1,
                name: s[`sqlstep_${step.key}`],
                query: step.query,
                output: outputs[i],
                ran: outputs[i] !== null,
                rows: outputs[i] !== null ? s.sqlstep_rows.replace('{$a}', String(rowCount(outputs[i]))) : '',
                preview: step.preview && rowCount(outputs[i]) >= PREVIEW_ROWS ? s.sqlstep_preview : '',
                error: i === firstMissing ? error : '',
                notrun: outputs[i] === null && i !== firstMissing ? s.sqlstep_notrun : '',
            })),
        });
    } catch (e) {
        Notification.exception(e);
    }
};
