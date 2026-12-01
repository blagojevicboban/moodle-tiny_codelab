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
 * Relational algebra to SQL: an expression with selection, projection, rename, joins, product and the set operations
 * is read, written as SQL for MariaDB and run on the tables of the example.
 *
 * Written with symbols or words: σ[cond](R) or select[cond](R), π[a, b](R) or project[a, b](R), ρ[name](R) or
 * rename[name](R), R ⋈ S (natural join) or R join S, R ⋈[cond] S, R × S or R cross S, R ∪ S or R union S,
 * R − S or R minus S, R ∩ S or R intersect S. Projection keeps distinct rows, as in the algebra.
 *
 * @module     tiny_codelab/relalg
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import Notification from 'core/notification';
import {component} from './common';
import {run} from './runner';
import {stepScript, splitStepOutput} from './sqlstep';

/** Words for the operators, and their symbols. */
const UNARY = {'σ': 'select', 'select': 'select', 'π': 'project', 'project': 'project', 'ρ': 'rename', 'rename': 'rename'};
const BINARY = {'⋈': 'join', 'join': 'join', '×': 'cross', 'cross': 'cross', '∪': 'union', 'union': 'union', '−': 'minus',
    '-': 'minus', 'minus': 'minus', '∩': 'intersect', 'intersect': 'intersect'};
/** Binding of the binary operators: joins and product before intersection before union and difference. */
const LEVEL = {join: 3, cross: 3, intersect: 2, union: 1, minus: 1};

/**
 * The tokens of an expression: symbols, words, [...] arguments and parentheses.
 *
 * @param {string} text
 * @returns {Array<{type: string, value: string, at: number}>}
 */
export const tokenize = (text) => {
    const src = String(text || '');
    const out = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (/\s/.test(ch)) {
            i++;
        } else if (ch === '[') {
            // The argument of an operator, up to the matching ].
            let depth = 1;
            let j = i + 1;
            while (j < src.length && depth > 0) {
                if (src[j] === '[') {
                    depth++;
                } else if (src[j] === ']') {
                    depth--;
                }
                j++;
            }
            if (depth > 0) {
                throw new Error(`[ at ${i + 1}`);
            }
            out.push({type: 'arg', value: src.slice(i + 1, j - 1).trim(), at: i});
            i = j;
        } else if (ch === '(' || ch === ')') {
            out.push({type: ch, value: ch, at: i});
            i++;
        } else if ('σπρ⋈×∪−∩-'.includes(ch)) {
            out.push({type: 'op', value: ch, at: i});
            i++;
        } else if (/[A-Za-z_]/.test(ch)) {
            let j = i;
            while (j < src.length && /[\w$]/.test(src[j])) {
                j++;
            }
            const word = src.slice(i, j);
            const low = word.toLowerCase();
            out.push({type: UNARY[low] || BINARY[low] ? 'op' : 'name', value: UNARY[low] || BINARY[low] ? low : word, at: i});
            i = j;
        } else {
            throw new Error(`${ch} at ${i + 1}`);
        }
    }
    return out;
};

/**
 * Parse an expression into a tree.
 *
 * @param {string} text
 * @returns {Object} {op: 'rel', name} | {op: 'select'|'project'|'rename', arg, child} | {op: binary, arg, left, right}
 */
export const parse = (text) => {
    const toks = tokenize(text);
    let pos = 0;
    const peek = () => toks[pos];
    const fail = (what) => {
        const t = peek();
        throw new Error(t ? `${what} at ${t.at + 1}` : `${what} at the end`);
    };
    const primary = () => {
        const t = peek();
        if (!t) {
            return fail('A relation is missing');
        }
        if (t.type === 'op' && UNARY[t.value]) {
            pos++;
            const arg = peek()?.type === 'arg' ? toks[pos++].value : fail('[...] is missing');
            if (peek()?.type !== '(') {
                return fail('( is missing');
            }
            pos++;
            const child = expression(0);
            if (peek()?.type !== ')') {
                return fail(') is missing');
            }
            pos++;
            return {op: UNARY[t.value], arg, child};
        }
        if (t.type === '(') {
            pos++;
            const inner = expression(0);
            if (peek()?.type !== ')') {
                return fail(') is missing');
            }
            pos++;
            return inner;
        }
        if (t.type === 'name') {
            pos++;
            return {op: 'rel', name: t.value};
        }
        return fail('A relation is missing');
    };
    const expression = (min) => {
        let left = primary();
        for (;;) {
            const t = peek();
            const op = t?.type === 'op' ? BINARY[t.value] : null;
            if (!op || LEVEL[op] <= min) {
                return left;
            }
            pos++;
            const arg = op === 'join' && peek()?.type === 'arg' ? toks[pos++].value : '';
            const right = expression(LEVEL[op]);
            left = {op, arg, left, right};
        }
    };
    const tree = expression(0);
    if (pos < toks.length) {
        fail('Unexpected text');
    }
    return tree;
};

/**
 * SQL for a tree: a SELECT statement (without the semicolon).
 *
 * @param {Object} node
 * @returns {string}
 */
export const toSql = (node) => {
    let n = 0;
    // A source of FROM: a table by its name, anything else as a derived table with an alias.
    const from = (child, alias = '') => {
        if (child.op === 'rel') {
            return alias ? `${child.name} AS ${alias}` : child.name;
        }
        n++;
        return `(${sql(child)}) AS ${alias || `t${n}`}`;
    };
    const sql = (node) => {
        switch (node.op) {
            case 'rel': return `SELECT * FROM ${node.name}`;
            case 'select': return `SELECT * FROM ${from(node.child)} WHERE ${node.arg}`;
            case 'project': return `SELECT DISTINCT ${node.arg} FROM ${from(node.child)}`;
            case 'rename': return `SELECT * FROM ${from(node.child, node.arg)}`;
            case 'join': return node.arg
                ? `SELECT * FROM ${from(node.left)} JOIN ${from(node.right)} ON ${node.arg}`
                : `SELECT * FROM ${from(node.left)} NATURAL JOIN ${from(node.right)}`;
            case 'cross': return `SELECT * FROM ${from(node.left)} CROSS JOIN ${from(node.right)}`;
            case 'union': return `(${sql(node.left)}) UNION (${sql(node.right)})`;
            case 'minus': return `(${sql(node.left)}) EXCEPT (${sql(node.right)})`;
            default: return `(${sql(node.left)}) INTERSECT (${sql(node.right)})`;
        }
    };
    return sql(node);
};

/**
 * Translate an expression; the error tells where reading stopped.
 *
 * @param {string} text
 * @returns {{sql: string, error: string}}
 */
export const translate = (text) => {
    try {
        return {sql: `${toSql(parse(text))};`, error: ''};
    } catch (e) {
        return {sql: '', error: e.message};
    }
};

/**
 * Mount the relational algebra panel: an expression, symbol buttons, its SQL and its result.
 *
 * @param {HTMLElement} panel
 * @param {Object} options
 * @param {string} [options.setup] hidden setup of the example (the tables)
 * @param {function(): string} [options.getCode] the code of the editor, run before the expression (tables made there)
 * @param {number} [options.contextid]
 * @returns {Promise<void>}
 */
export const mountRelAlg = async(panel, {setup = '', getCode = () => '', contextid = M.cfg.contextid}) => {
    const keys = ['relalg_title', 'relalg_intro', 'relalg_run', 'relalg_error', 'relalg_expression', 'sqlstep_running'];
    const values = await getStrings(keys.map((key) => ({key, component})));
    const s = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    const symbols = ['σ[]()', 'π[]()', 'ρ[]()', '⋈', '×', '∪', '−', '∩'].map((sym) => ({sym, label: sym.slice(0, 1)}));
    const {html, js} = await Templates.renderForPromise('tiny_codelab/relalg', {
        title: s.relalg_title, intro: s.relalg_intro, run: s.relalg_run, expression: s.relalg_expression, symbols,
    });
    Templates.replaceNodeContents(panel, html, js);
    const input = panel.querySelector('[data-region="ra-input"]');
    const sqlOut = panel.querySelector('[data-region="ra-sql"]');
    const result = panel.querySelector('[data-region="ra-result"]');
    panel.querySelectorAll('[data-action="ra-symbol"]').forEach((btn) => btn.addEventListener('click', () => {
        const at = input.selectionStart ?? input.value.length;
        const text = btn.dataset.sym;
        input.value = input.value.slice(0, at) + text + input.value.slice(input.selectionEnd ?? at);
        // The cursor goes into the [] of an operator.
        const caret = at + (text.includes('[') ? text.indexOf('[') + 1 : text.length);
        input.focus();
        input.setSelectionRange(caret, caret);
    }));
    panel.querySelector('[data-action="ra-run"]').addEventListener('click', async() => {
        const {sql, error} = translate(input.value);
        sqlOut.textContent = sql;
        sqlOut.hidden = !sql;
        result.classList.toggle('text-danger', Boolean(error));
        if (error) {
            result.textContent = s.relalg_error.replace('{$a}', error);
            return;
        }
        result.textContent = s.sqlstep_running;
        try {
            // The code of the editor first (tables it makes), then the expression after a marker.
            const script = [setup.trim(), stepScript(String(getCode() || '').trim(), [{query: sql.replace(/;$/, '')}])]
                .filter(Boolean).join('\n');
            const res = await run('mysql', script, '', contextid);
            const err = `${res.stderr || ''}${res.cmpinfo || ''}`.trim();
            result.classList.toggle('text-danger', Boolean(err));
            result.textContent = err || splitStepOutput(res.stdout, 1)[0] || '';
        } catch (e) {
            Notification.exception(e);
        }
    });
};
