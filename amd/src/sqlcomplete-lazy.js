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
 * SQL typing help that knows the schema: tables and columns from the hidden setup and from the code (parsed by
 * tiny_codelab/sqlddl), only the columns of one table after "alias.", tables after FROM, JOIN, INTO, UPDATE and
 * REFERENCES, then MariaDB keywords and functions with their signature. Language-neutral, like the library help.
 *
 * @module     tiny_codelab/sqlcomplete-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {parseDdl, tokenizeSql} from './sqlddl-lazy';

/** Keywords offered as they are (upper case). */
export const SQL_KEYWORDS = [
    'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'ON', 'USING', 'GROUP BY',
    'HAVING', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'DISTINCT', 'AS', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE',
    'IS NULL', 'IS NOT NULL', 'EXISTS', 'UNION', 'UNION ALL', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
    'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'CREATE VIEW', 'CREATE INDEX', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES',
    'UNIQUE', 'NOT NULL', 'DEFAULT', 'AUTO_INCREMENT', 'CHECK', 'ON DELETE CASCADE', 'ON DELETE SET NULL', 'CASE', 'WHEN',
    'THEN', 'ELSE', 'END', 'WITH', 'WITH RECURSIVE', 'BEGIN', 'COMMIT', 'ROLLBACK', 'INT', 'BIGINT', 'DECIMAL', 'VARCHAR',
    'CHAR', 'TEXT', 'DATE', 'DATETIME', 'BOOLEAN', 'NULL', 'TRUE', 'FALSE',
];

/** MariaDB functions: name and parameters. */
export const SQL_FUNCTIONS = [
    ['COUNT', 'expr'], ['SUM', 'expr'], ['AVG', 'expr'], ['MIN', 'expr'], ['MAX', 'expr'],
    ['GROUP_CONCAT', 'expr SEPARATOR \', \''], ['CONCAT', 'str1, str2, ...'], ['CONCAT_WS', 'separator, str1, str2, ...'],
    ['SUBSTRING', 'str, pos, len'], ['LENGTH', 'str'], ['CHAR_LENGTH', 'str'], ['UPPER', 'str'], ['LOWER', 'str'],
    ['TRIM', 'str'], ['REPLACE', 'str, from, to'], ['LEFT', 'str, len'], ['RIGHT', 'str, len'], ['ROUND', 'x, decimals'],
    ['FLOOR', 'x'], ['CEIL', 'x'], ['ABS', 'x'], ['MOD', 'x, y'], ['POWER', 'x, y'], ['SQRT', 'x'], ['NOW', ''],
    ['CURDATE', ''], ['DATE_FORMAT', 'date, \'%d.%m.%Y\''], ['YEAR', 'date'], ['MONTH', 'date'], ['DAY', 'date'],
    ['DATEDIFF', 'date1, date2'], ['DATE_ADD', 'date, INTERVAL 1 DAY'], ['TIMESTAMPDIFF', 'unit, from, to'],
    ['IFNULL', 'expr, value'], ['COALESCE', 'expr1, expr2, ...'], ['NULLIF', 'expr1, expr2'], ['IF', 'cond, then, else'],
    ['CAST', 'expr AS type'], ['RAND', ''], ['ROW_NUMBER', ''], ['RANK', ''],
];

/** Words after which a table name comes. */
const TABLE_CONTEXT = new Set(['FROM', 'JOIN', 'INTO', 'UPDATE', 'TABLE', 'REFERENCES']);

/** Words that end the list of tables of a FROM clause, and that are never an alias. */
const CLAUSE_WORDS = new Set(['WHERE', 'GROUP', 'ORDER', 'HAVING', 'LIMIT', 'ON', 'USING', 'SET', 'VALUES', 'UNION',
    'JOIN', 'INNER', 'LEFT', 'RIGHT', 'CROSS', 'NATURAL', 'OUTER', 'FULL', 'STRAIGHT_JOIN', 'SELECT', 'AS', 'WINDOW',
    'FOR', 'INTO', 'RETURNING', 'PARTITION']);

/**
 * The tokens (no comments) of the statement around a character offset.
 *
 * @param {Array<Object>} tokens of tokenizeSql
 * @param {number} offset
 * @returns {Array<Object>}
 */
const statementAt = (tokens, offset) => {
    let start = 0;
    let end = tokens.length;
    let depth = 0;
    tokens.forEach((tok, i) => {
        if (tok.type !== 'punct') {
            return;
        }
        if (tok.value === '(') {
            depth++;
        } else if (tok.value === ')') {
            depth = Math.max(0, depth - 1);
        } else if (tok.value === ';' && depth === 0) {
            if (tok.end <= offset) {
                start = i + 1;
            } else if (end === tokens.length) {
                end = i;
            }
        }
    });
    return tokens.slice(start, end).filter((tok) => tok.type !== 'comment');
};

/**
 * Whether a token can be a name.
 *
 * @param {?Object} tok
 * @returns {boolean}
 */
const isWord = (tok) => Boolean(tok) && (tok.type === 'word' || tok.type === 'quoted' || tok.type === 'ident');

/**
 * A name without its quotes.
 *
 * @param {Object} tok
 * @returns {string}
 */
const nameOf = (tok) => String(tok.value).replace(/^[`"]|[`"]$/g, '');

/**
 * Read "table [AS] alias" (also "db.table") at a token and remember the table under its name and alias.
 *
 * @param {Array<Object>} stmt
 * @param {number} j index of the table name
 * @param {Map<string, string>} found
 */
const readTableAt = (stmt, j, found) => {
    const t = stmt[j];
    if (!isWord(t) || CLAUSE_WORDS.has(t.upper)) {
        return;
    }
    let tableName = nameOf(t);
    let k = j + 1;
    if (stmt[k]?.value === '.' && isWord(stmt[k + 1])) {
        tableName = nameOf(stmt[k + 1]);
        k += 2;
    }
    found.set(tableName.toLowerCase(), tableName);
    const alias = stmt[k]?.upper === 'AS' ? stmt[k + 1] : stmt[k];
    if (isWord(alias) && !CLAUSE_WORDS.has(alias.upper) && !TABLE_CONTEXT.has(alias.upper)) {
        found.set(nameOf(alias).toLowerCase(), tableName);
    }
};

/**
 * Tables named in a statement and their aliases: {alias or name (lower case) -> table name}.
 *
 * @param {Array<Object>} stmt tokens of one statement
 * @returns {Map<string, string>}
 */
export const statementTables = (stmt) => {
    const found = new Map();
    let inFrom = false;
    for (let i = 0; i < stmt.length; i++) {
        const tok = stmt[i];
        const upper = tok.upper || '';
        const afterTableWord = TABLE_CONTEXT.has(upper) || (inFrom && tok.type === 'punct' && tok.value === ',');
        if (upper === 'FROM') {
            inFrom = true;
        } else if (isWord(tok) && CLAUSE_WORDS.has(upper) && upper !== 'AS' && upper !== 'JOIN') {
            inFrom = false;
        }
        if (afterTableWord) {
            readTableAt(stmt, i + 1, found);
        }
    }
    return found;
};

/**
 * Completion items for SQL at a character offset.
 *
 * @param {Object} args
 * @param {string} args.text the code of the editor
 * @param {number} args.offset the place of the cursor in the code
 * @param {string} [args.setup] hidden setup SQL that runs before the code
 * @returns {Array<{label: string, kind: string, detail: string, insertText: string, snippet: boolean, sortText: string}>}
 */
export const sqlCompletions = ({text, offset, setup = ''}) => {
    const code = String(text || '');
    let model;
    try {
        model = parseDdl(code, {setup, lockSetup: true});
    } catch (e) {
        model = {tables: []};
    }
    // Views can be read like tables: their columns are offered too.
    const views = (model.views || []).map((v) => ({
        name: v.name,
        columns: (v.columns || []).map((name) => ({name, type: 'VIEW'})),
    }));
    const tables = [...(model.tables || []), ...views];
    const byName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
    const before = code.slice(0, offset);
    const columnItems = (table, sortText, qualify = false) => table.columns.map((col) => ({
        label: col.name,
        kind: 'column',
        detail: `${qualify ? `${table.name}.` : ''}${col.name} ${col.type}${col.pk ? ' PK' : ''}${col.fk ? ' FK' : ''}`.trim(),
        insertText: col.name,
        snippet: false,
        sortText: `${sortText}${col.name.toLowerCase()}`,
    }));

    // After "alias." or "table.": only the columns of that table.
    const qualified = before.match(/([A-Za-z_][\w$]*|`[^`]+`)\.([\w$]*)$/);
    const {tokens} = tokenizeSql(code);
    const stmt = statementAt(tokens, offset);
    const named = statementTables(stmt.filter((tok) => tok.end <= offset || tok.start >= offset));
    if (qualified) {
        const q = qualified[1].replace(/`/g, '').toLowerCase();
        const table = byName.get((named.get(q) || q).toLowerCase());
        return table ? columnItems(table, '0') : [];
    }

    const tableItems = (sortText) => tables.map((t) => ({
        label: t.name,
        kind: 'table',
        detail: `${t.name} (${t.columns.map((c) => c.name).join(', ')})`,
        insertText: t.name,
        snippet: false,
        sortText: `${sortText}${t.name.toLowerCase()}`,
    }));

    // The last word before the one being typed.
    const prev = [...stmt].reverse().find((tok) => tok.end <= offset - (before.match(/[\w$]*$/)[0].length));
    if (prev && (TABLE_CONTEXT.has(prev.upper) || (prev.value === ',' && /\bFROM\b[^;]*$/i.test(before) &&
            !/\b(WHERE|GROUP|ORDER|HAVING|LIMIT|ON)\b[^;]*$/i.test(before.replace(/^[\s\S]*\bFROM\b/i, ''))))) {
        return tableItems('0');
    }

    const items = [];
    const inStatement = [...new Set(named.values())].map((n) => byName.get(n.toLowerCase())).filter(Boolean);
    inStatement.forEach((t) => items.push(...columnItems(t, '1', inStatement.length > 1)));
    if (!inStatement.length) {
        tables.forEach((t) => items.push(...columnItems(t, '3', true)));
    }
    items.push(...tableItems('2'));
    SQL_FUNCTIONS.forEach(([fn, args]) => items.push({
        label: fn,
        kind: 'function',
        detail: `${fn}(${args})`,
        insertText: args ? `${fn}(\${1})` : `${fn}()`,
        snippet: true,
        sortText: `4${fn.toLowerCase()}`,
    }));
    SQL_KEYWORDS.forEach((kw) => items.push({
        label: kw,
        kind: 'keyword',
        detail: '',
        insertText: kw,
        snippet: false,
        sortText: `5${kw.toLowerCase()}`,
    }));
    // The same column in two tables would show twice: keep the first.
    const seen = new Set();
    return items.filter((item) => {
        const key = `${item.kind}:${item.label}:${item.detail}`;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
};

/**
 * Register the SQL typing help in a Monaco instance. The hidden setup of an editor comes from the function the editor
 * keeps on its model (model.codelabSqlSetup, set by tiny_codelab/monaco from the option sqlSetup).
 *
 * @param {Object} monaco
 */
export const registerSqlAssist = (monaco) => {
    if (monaco.codelabSqlAssist) {
        return;
    }
    monaco.codelabSqlAssist = true;
    const kinds = {
        table: monaco.languages.CompletionItemKind.Struct,
        column: monaco.languages.CompletionItemKind.Field,
        'function': monaco.languages.CompletionItemKind.Function,
        keyword: monaco.languages.CompletionItemKind.Keyword,
    };
    monaco.languages.registerCompletionItemProvider('mysql', {
        triggerCharacters: ['.'],
        provideCompletionItems: (model, position) => {
            const word = model.getWordUntilPosition(position);
            const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
            const setupFn = model.codelabSqlSetup;
            const items = sqlCompletions({
                text: model.getValue(),
                offset: model.getOffsetAt(position),
                setup: typeof setupFn === 'function' ? String(setupFn() || '') : '',
            });
            return {
                suggestions: items.map((item) => ({
                    label: item.label,
                    kind: kinds[item.kind],
                    detail: item.detail || undefined,
                    insertText: item.insertText,
                    insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
                    sortText: item.sortText,
                    range,
                })),
            };
        },
    });
};
