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
 * Explanations of common MariaDB errors for beginners, like tiny_codelab/compilehint for the compilers: the error
 * code chooses a translated explanation, the name in the message (a column, a table, a value) is shown in it, and the
 * line of the error links to the editor.
 *
 * @module     tiny_codelab/sqlhint-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import {component} from './common';
import {appendFormatted, lineBadge} from './compilehint-lazy';

/** MariaDB error codes and the key of their explanation (string sql_<key>). */
export const SQL_ERRORS = {
    '1005': 'fk_def', '1215': 'fk_def', '1824': 'fk_def',
    '1044': 'denied', '1142': 'denied', '1227': 'denied',
    '1048': 'null_column',
    '1050': 'table_exists',
    '1051': 'unknown_table_drop',
    '1052': 'ambiguous',
    '1054': 'unknown_column',
    '1055': 'not_grouped',
    '1060': 'dup_column',
    '1062': 'duplicate',
    '1064': 'syntax',
    '1066': 'not_unique_alias',
    '1068': 'multiple_pk',
    '1093': 'same_table_subquery',
    '1111': 'group_function',
    '1136': 'column_count',
    '1140': 'mix_group',
    '1146': 'no_table',
    '1205': 'lock_wait',
    '1213': 'deadlock',
    '1241': 'operand_columns',
    '1242': 'subquery_rows',
    '1264': 'out_of_range',
    '1292': 'bad_date',
    '1364': 'no_default',
    '1366': 'bad_value',
    '1406': 'too_long',
    '1451': 'fk_parent', '1217': 'fk_parent',
    '1452': 'fk_child', '1216': 'fk_child',
    '1630': 'no_function',
    '1969': 'statement_time',
    '3819': 'check_failed', '4025': 'check_failed',
};

/** Errors whose explanation names a column, a table, a value or a function from the message. */
const WITH_SUBJECT = new Set([1048, 1050, 1051, 1052, 1054, 1055, 1060, 1062, 1064, 1066, 1146, 1264, 1364, 1406, 1630,
    3819, 4025]);

/** Default number of explanations shown at once. */
const MAX_HINTS = 3;

/**
 * The name an error message is about: the first quoted name without the database prefix, or the function name.
 *
 * @param {number} code
 * @param {string} message
 * @returns {string}
 */
const subjectOf = (code, message) => {
    if (!WITH_SUBJECT.has(code)) {
        return '';
    }
    if (code === 1630) {
        const fn = message.match(/FUNCTION\s+(\S+)\s+does not exist/i);
        return fn ? fn[1].split('.').pop() : '';
    }
    if (code === 1064) {
        const near = message.match(/near '([\s\S]*?)' at line/i);
        const text = near ? near[1].split('\n')[0].trim() : '';
        return text.length > 40 ? `${text.slice(0, 40)}...` : text;
    }
    const quoted = message.match(/['`]([^'`]+)['`]/);
    if (!quoted) {
        return '';
    }
    // The name cl_xxx.table or cl_xxx.table.column: the last part is what the student wrote.
    const parts = quoted[1].split('.');
    return parts.length > 1 && /^cl_/.test(parts[0]) ? parts.slice(1).join('.') : quoted[1];
};

/**
 * Find MariaDB errors in the output of a run.
 *
 * @param {string} output
 * @param {number} [maxHints]
 * @returns {Array<{code: number, key: string, line: number, subject: string}>}
 */
export const parseSqlErrors = (output, maxHints = MAX_HINTS) => {
    const hints = [];
    const seen = new Set();
    const re = /ERROR (\d{4}) \([0-9A-Z]{5}\)(?: at line (\d+))?: ([^\n]*)/g;
    let m;
    while ((m = re.exec(String(output || ''))) !== null && hints.length < maxHints) {
        const code = Number(m[1]);
        const key = SQL_ERRORS[code];
        if (!key) {
            continue;
        }
        const subject = subjectOf(code, m[3]);
        const id = `${key}:${subject}`;
        if (seen.has(id)) {
            continue;
        }
        seen.add(id);
        hints.push({code, key, line: m[2] ? Number(m[2]) : 0, subject});
    }
    return hints;
};

/**
 * Whether an output has a MariaDB error with an explanation.
 *
 * @param {string} output
 * @returns {boolean}
 */
export const hasSqlError = (output) => parseSqlErrors(output, 1).length > 0;

/**
 * Build the explanation panel for MariaDB errors, or null when no known error is in the output.
 *
 * @param {string} output
 * @param {Object} [options]
 * @param {number} [options.offset] lines of hidden setup before the editor's code
 * @param {function(number): void} [options.onLine] called when the user clicks a line number
 * @param {boolean} [options.lines] show the line numbers (false when the hidden lines are not known)
 * @returns {Promise<?HTMLElement>}
 */
export const renderSqlHints = async(output, {offset = 0, onLine = null, lines = true} = {}) => {
    const hints = parseSqlErrors(output);
    if (!hints.length) {
        return null;
    }
    const requests = [{key: 'sqlhint_title', component}, {key: 'cmphint_line', component},
        ...hints.map((h) => ({key: `sql_${h.key}`, component, param: h.subject || '?'}))];
    const values = await getStrings(requests);

    const box = document.createElement('aside');
    box.className = 'tiny_codelab-cmphints tiny_codelab-sqlhints alert alert-info py-2 px-3 mt-2 mb-1 small';
    const title = document.createElement('div');
    title.className = 'tiny_codelab-cmphints-title fw-bold mb-1';
    title.textContent = values[0];
    const list = document.createElement('ul');
    list.className = 'tiny_codelab-cmphints-list mb-0 ps-3';
    hints.forEach((hint, i) => {
        const item = document.createElement('li');
        const shown = hint.line - offset;
        if (lines && shown > 0) {
            item.append(lineBadge(shown, values[1], onLine));
        }
        const code = document.createElement('span');
        code.className = 'tiny_codelab-sqlhints-code me-1 text-muted';
        code.textContent = `${hint.code}`;
        item.append(code);
        appendFormatted(item, values[i + 2]);
        list.append(item);
    });
    box.append(title, list);
    return box;
};
