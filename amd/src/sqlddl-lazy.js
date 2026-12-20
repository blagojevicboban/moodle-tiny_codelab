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
 * MariaDB / MySQL DDL tokenizer, parser, generator, query-join extractor and schema linter for the CodeLab ER diagram.
 *
 * Preserves exact source character spans so diagram edits modify only the affected DDL statement while keeping comments,
 * INSERT INTO data and SELECT queries byte-for-byte untouched.
 *
 * @module     tiny_codelab/sqlddl-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const MAX_SAMPLE_ROWS = 5;
const LAYOUT_COMMENT_RE = /--\s*@er-layout\s+([^\r\n]*)/i;
const IDENT_SAFE_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED_WORDS = new Set([
    'SELECT', 'FROM', 'WHERE', 'TABLE', 'INDEX', 'KEY', 'PRIMARY', 'FOREIGN', 'REFERENCES',
    'ORDER', 'GROUP', 'BY', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'VALUES',
    'DEFAULT', 'NULL', 'NOT', 'UNIQUE', 'CHECK', 'CONSTRAINT', 'JOIN', 'ON', 'AS', 'INTO',
]);

/**
 * Strip surrounding backticks or quotes from a SQL identifier.
 *
 * @param {string} raw
 * @returns {string}
 */
export const unquoteId = (raw) => String(raw || '').trim().replace(/^[`"'[]|[`"'\]]$/g, '');

/**
 * Quote a SQL identifier with backticks only when needed.
 *
 * @param {string} name
 * @returns {string}
 */
export const quoteId = (name) => {
    const clean = unquoteId(name);
    if (!clean) {
        return '`unnamed`';
    }
    if (!IDENT_SAFE_RE.test(clean) || RESERVED_WORDS.has(clean.toUpperCase())) {
        return `\`${clean.replace(/`/g, '``')}\``;
    }
    return clean;
};

/**
 * Read a quoted string or identifier starting at startIndex.
 *
 * @param {string} sql
 * @param {number} startIndex
 * @returns {{end: number, closed: boolean}}
 */
const readQuoted = (sql, startIndex) => {
    const quote = sql[startIndex];
    let i = startIndex + 1;
    while (i < sql.length) {
        const ch = sql[i];
        if (ch === '\\' && quote !== '`' && i + 1 < sql.length) {
            i += 2;
            continue;
        }
        i++;
        if (ch === quote) {
            if (sql[i] === quote) {
                i++;
                continue;
            }
            return {end: i, closed: true};
        }
    }
    return {end: sql.length, closed: false};
};

/**
 * Read one token at index i of src.
 *
 * @param {string} src
 * @param {number} i
 * @returns {{tok: Object, next: number, unclosedQuote: boolean, unclosedComment: boolean}}
 */
const readNextToken = (src, i) => {
    const n = src.length;
    const ch = src[i];
    const next = src[i + 1] || '';

    if ((ch === '-' && next === '-') || ch === '#') {
        const nl = src.indexOf('\n', i);
        const end = nl < 0 ? n : nl;
        return {tok: {type: 'comment', value: src.slice(i, end), upper: '', start: i, end},
            next: end, unclosedQuote: false, unclosedComment: false};
    }
    if (ch === '/' && next === '*') {
        const close = src.indexOf('*/', i + 2);
        const end = close < 0 ? n : close + 2;
        return {tok: {type: 'comment', value: src.slice(i, end), upper: '', start: i, end},
            next: end, unclosedQuote: false, unclosedComment: close < 0};
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
        const q = readQuoted(src, i);
        const value = src.slice(i, q.end);
        const type = ch === '`' ? 'ident' : 'string';
        return {tok: {type, value, upper: unquoteId(value).toUpperCase(), start: i, end: q.end},
            next: q.end, unclosedQuote: !q.closed, unclosedComment: false};
    }
    if (/[0-9]/.test(ch)) {
        let end = i + 1;
        while (end < n && /[0-9.]/.test(src[end])) {
            end++;
        }
        const value = src.slice(i, end);
        return {tok: {type: 'number', value, upper: value, start: i, end},
            next: end, unclosedQuote: false, unclosedComment: false};
    }
    if (/[A-Za-z_]/.test(ch)) {
        let end = i + 1;
        while (end < n && /[A-Za-z0-9_$]/.test(src[end])) {
            end++;
        }
        const value = src.slice(i, end);
        return {tok: {type: 'word', value, upper: value.toUpperCase(), start: i, end},
            next: end, unclosedQuote: false, unclosedComment: false};
    }
    return {tok: {type: 'punct', value: ch, upper: ch, start: i, end: i + 1},
        next: i + 1, unclosedQuote: false, unclosedComment: false};
};

/**
 * Tokenize a SQL script into tokens with exact character spans.
 *
 * @param {string} sql
 * @returns {{tokens: Array<Object>, unclosedQuote: boolean, unclosedComment: boolean}}
 */
export const tokenizeSql = (sql) => {
    const src = String(sql || '');
    const tokens = [];
    let i = 0;
    let unclosedQuote = false;
    let unclosedComment = false;
    const n = src.length;

    while (i < n) {
        if (/\s/.test(src[i])) {
            i++;
            continue;
        }
        const step = readNextToken(src, i);
        tokens.push(step.tok);
        if (step.unclosedQuote) {
            unclosedQuote = true;
        }
        if (step.unclosedComment) {
            unclosedComment = true;
        }
        i = step.next;
    }
    return {tokens, unclosedQuote, unclosedComment};
};

/**
 * The new delimiter of a DELIMITER line of the mariadb client, and where the line ends.
 *
 * @param {string} sql
 * @param {Object} tok the token DELIMITER
 * @returns {{delimiter: string, eol: number}}
 */
const readDelimiter = (sql, tok) => {
    const nl = sql.indexOf('\n', tok.end);
    const eol = nl < 0 ? sql.length : nl;
    return {delimiter: sql.slice(tok.end, eol).trim() || ';', eol};
};

/**
 * Split non-comment tokens into top-level statements separated by semicolons.
 *
 * @param {string} sql
 * @param {Array<Object>} tokens
 * @returns {Array<{tokens: Array<Object>, start: number, end: number, raw: string}>}
 */
export const splitStatements = (sql, tokens) => {
    const stmts = [];
    let current = [];
    let depth = 0;
    // The mariadb client command DELIMITER // lets a procedure or trigger body keep its semicolons.
    let delimiter = ';';
    let skipUntil = -1;
    const flush = (end) => {
        if (current.length) {
            const start = current[0].start;
            stmts.push({tokens: current, start, end, raw: sql.slice(start, end)});
            current = [];
        }
    };

    for (const tok of tokens) {
        if (tok.type === 'comment' || tok.start < skipUntil) {
            continue;
        }
        if (!current.length && tok.type === 'word' && tok.upper === 'DELIMITER') {
            ({delimiter, eol: skipUntil} = readDelimiter(sql, tok));
            continue;
        }
        if (delimiter !== ';' && depth === 0 && sql.startsWith(delimiter, tok.start)) {
            flush(tok.start + delimiter.length);
            skipUntil = tok.start + delimiter.length;
            continue;
        }
        if (tok.type === 'punct' && tok.value === ';' && depth === 0 && delimiter === ';') {
            flush(tok.end);
            continue;
        }
        if (tok.type === 'punct') {
            depth = Math.max(0, depth + (tok.value === '(' ? 1 : 0) - (tok.value === ')' ? 1 : 0));
        }
        current.push(tok);
    }
    if (current.length) {
        flush(current[current.length - 1].end);
    }
    return stmts;
};

/**
 * Read a balanced parenthesised token slice starting at openIdx.
 *
 * @param {Array<Object>} toks
 * @param {number} openIdx
 * @returns {{inner: Array<Object>, closeIdx: number}|null}
 */
const readTokenParens = (toks, openIdx) => {
    if (!toks[openIdx] || toks[openIdx].value !== '(') {
        return null;
    }
    let depth = 0;
    for (let i = openIdx; i < toks.length; i++) {
        if (toks[i].value === '(') {
            depth++;
        } else if (toks[i].value === ')') {
            depth--;
            if (depth === 0) {
                return {inner: toks.slice(openIdx + 1, i), closeIdx: i};
            }
        }
    }
    return null;
};

/**
 * Split a token list by top-level commas.
 *
 * @param {Array<Object>} toks
 * @returns {Array<Array<Object>>}
 */
const splitByComma = (toks) => {
    const groups = [];
    let cur = [];
    let depth = 0;
    for (const t of toks) {
        if (t.value === '(') {
            depth++;
            cur.push(t);
        } else if (t.value === ')') {
            if (depth > 0) {
                depth--;
            }
            cur.push(t);
        } else if (t.value === ',' && depth === 0) {
            if (cur.length) {
                groups.push(cur);
                cur = [];
            }
        } else {
            cur.push(t);
        }
    }
    if (cur.length) {
        groups.push(cur);
    }
    return groups;
};

/**
 * Read a possibly schema-qualified identifier (e.g. db.table) and return the final name and next index.
 *
 * @param {Array<Object>} toks
 * @param {number} idx
 * @returns {{name: string, next: number}|null}
 */
const readTableName = (toks, idx) => {
    if (idx >= toks.length) {
        return null;
    }
    let name = unquoteId(toks[idx].value);
    let next = idx + 1;
    while (next + 1 < toks.length && toks[next].value === '.') {
        name = unquoteId(toks[next + 1].value);
        next += 2;
    }
    return name ? {name, next} : null;
};

/**
 * Extract identifier list from a parenthesised token slice like (a, b).
 *
 * @param {Array<Object>} inner
 * @returns {string[]}
 */
const readColumnList = (inner) => splitByComma(inner)
    .map((group) => (group.length ? unquoteId(group[0].value) : ''))
    .filter(Boolean);

/**
 * Parse ON DELETE / ON UPDATE actions from tokens starting at startIdx.
 *
 * @param {Array<Object>} toks
 * @param {number} startIdx
 * @returns {{onDelete: string, onUpdate: string}}
 */
const parseReferentialActions = (toks, startIdx) => {
    let onDelete = '';
    let onUpdate = '';
    let i = startIdx;
    while (i < toks.length) {
        if (toks[i].upper === 'ON' && i + 2 < toks.length) {
            const event = toks[i + 1].upper;
            let action = toks[i + 2].upper;
            if ((action === 'SET' || action === 'NO') && i + 3 < toks.length) {
                action = `${action} ${toks[i + 3].upper}`;
                i += 4;
            } else {
                i += 3;
            }
            if (event === 'DELETE') {
                onDelete = action;
            } else if (event === 'UPDATE') {
                onUpdate = action;
            }
            continue;
        }
        i++;
    }
    return {onDelete, onUpdate};
};

/**
 * Parse a REFERENCES table (cols) [ON DELETE ...] [ON UPDATE ...] clause starting at the REFERENCES keyword.
 *
 * @param {Array<Object>} toks
 * @param {number} refIdx
 * @returns {?{refTable: string, refColumns: string[], onDelete: string, onUpdate: string}}
 */
const parseReferences = (toks, refIdx) => {
    const tbl = readTableName(toks, refIdx + 1);
    if (!tbl) {
        return null;
    }
    const parens = readTokenParens(toks, tbl.next);
    if (!parens) {
        return null;
    }
    const refColumns = readColumnList(parens.inner);
    if (!refColumns.length) {
        return null;
    }
    const {onDelete, onUpdate} = parseReferentialActions(toks, parens.closeIdx + 1);
    return {refTable: tbl.name, refColumns, onDelete, onUpdate};
};

/**
 * Parse a DEFAULT value expression starting right after the DEFAULT keyword.
 *
 * @param {Array<Object>} item
 * @param {number} valIdx
 * @param {string} sql
 * @returns {{value: ?string, nextIdx: number}}
 */
const readDefaultValue = (item, valIdx, sql) => {
    const valTok = item[valIdx];
    if (!valTok) {
        return {value: null, nextIdx: valIdx - 1};
    }
    if (valTok.value === '(') {
        const parens = readTokenParens(item, valIdx);
        return parens ? {value: sql.slice(valTok.start, item[parens.closeIdx].end), nextIdx: parens.closeIdx}
            : {value: null, nextIdx: valIdx};
    }
    if ((valTok.value === '-' || valTok.value === '+') && item[valIdx + 1]) {
        return {value: `${valTok.value}${item[valIdx + 1].value}`, nextIdx: valIdx + 1};
    }
    return {value: valTok.value, nextIdx: valIdx};
};

/**
 * Parse a column type (including optional length and UNSIGNED/ZEROFILL modifiers).
 *
 * @param {Array<Object>} item
 * @param {string} sql
 * @returns {?{type: string, nextIdx: number}}
 */
const readColumnType = (item, sql) => {
    let idx = 1;
    let type = item[idx].upper;
    idx++;
    if (idx < item.length && item[idx].value === '(') {
        const parens = readTokenParens(item, idx);
        if (!parens) {
            return null;
        }
        type += sql.slice(item[idx].start, item[parens.closeIdx].end).replace(/\s+/g, ' ');
        idx = parens.closeIdx + 1;
    }
    while (idx < item.length && (item[idx].upper === 'UNSIGNED' || item[idx].upper === 'ZEROFILL')) {
        type += ` ${item[idx].upper}`;
        idx++;
    }
    return {type, nextIdx: idx};
};

/**
 * Parse a column definition item inside CREATE TABLE or ALTER TABLE ADD/MODIFY.
 *
 * @param {Array<Object>} item
 * @param {string} sql
 * @returns {?{column: Object, fk: ?Object}}
 */
const parseColumnDef = (item, sql) => {
    if (item.length < 2) {
        return null;
    }
    const colName = unquoteId(item[0].value);
    const typeInfo = colName ? readColumnType(item, sql) : null;
    if (!typeInfo) {
        return null;
    }

    const flags = {pk: false, notNull: false, unique: false, autoIncrement: false, defaultValue: null};
    let fk = null;

    for (let i = typeInfo.nextIdx; i < item.length; i++) {
        const u = item[i].upper;
        const nextU = item[i + 1]?.upper || '';
        if (u === 'PRIMARY' && nextU === 'KEY') {
            flags.pk = true;
            i++;
        } else if (u === 'NOT' && nextU === 'NULL') {
            flags.notNull = true;
            i++;
        } else if (u === 'UNIQUE') {
            flags.unique = true;
            i += nextU === 'KEY' ? 1 : 0;
        } else if (u === 'AUTO_INCREMENT' || u === 'AUTOINCREMENT') {
            flags.autoIncrement = true;
        } else if (u === 'DEFAULT') {
            const def = readDefaultValue(item, i + 1, sql);
            flags.defaultValue = def.value;
            i = def.nextIdx;
        } else if (u === 'REFERENCES') {
            const ref = parseReferences(item, i);
            fk = ref ? {name: null, columns: [colName], ...ref} : null;
            break;
        }
    }

    return {
        column: {name: colName, type: typeInfo.type, ...flags, fk: Boolean(fk)},
        fk,
    };
};

/**
 * Recompute column.pk and column.fk flags from table.primaryKey and table.foreignKeys.
 *
 * @param {Object} table
 */
export const syncColumnKeyFlags = (table) => {
    const pkSet = new Set((table.primaryKey || []).map((c) => c.toLowerCase()));
    const fkSet = new Set();
    (table.foreignKeys || []).forEach((fk) => {
        (fk.columns || []).forEach((c) => fkSet.add(c.toLowerCase()));
    });
    const uqSingle = new Set(
        (table.uniqueKeys || []).filter((u) => u.length === 1).map((u) => u[0].toLowerCase())
    );
    table.columns.forEach((col) => {
        const low = col.name.toLowerCase();
        col.pk = pkSet.has(low);
        col.fk = fkSet.has(low);
        if (uqSingle.has(low)) {
            col.unique = true;
        }
        if (col.pk) {
            col.notNull = true;
        }
    });
};

/**
 * Parse a table-level constraint (PRIMARY KEY, FOREIGN KEY, UNIQUE, INDEX/CHECK).
 *
 * @param {Array<Object>} item
 * @param {?string} constraintName
 * @param {Object} acc
 * @returns {boolean} true if item was a table-level constraint
 */
const parseTableConstraint = (item, constraintName, acc) => {
    const head = item[0]?.upper || '';
    const head2 = item[1]?.upper || '';
    if (head === 'PRIMARY' && head2 === 'KEY') {
        const pkParens = readTokenParens(item, 2);
        if (pkParens) {
            readColumnList(pkParens.inner).forEach((c) => {
                if (!acc.primaryKey.some((p) => p.toLowerCase() === c.toLowerCase())) {
                    acc.primaryKey.push(c);
                }
            });
        }
        return true;
    }
    if (head === 'FOREIGN' && head2 === 'KEY') {
        const fkParens = readTokenParens(item, 2);
        if (fkParens) {
            const cols = readColumnList(fkParens.inner);
            const refIdx = item.findIndex((t, i) => i > fkParens.closeIdx && t.upper === 'REFERENCES');
            const ref = refIdx >= 0 ? parseReferences(item, refIdx) : null;
            if (cols.length && ref) {
                acc.foreignKeys.push({name: constraintName, columns: cols, ...ref});
            }
        }
        return true;
    }
    if (head === 'UNIQUE') {
        const offset = head2 === 'KEY' || head2 === 'INDEX' ? 2 : 1;
        const pIdx = item[offset]?.value === '(' ? offset : offset + 1;
        const uqParens = readTokenParens(item, pIdx);
        if (uqParens) {
            const cols = readColumnList(uqParens.inner);
            if (cols.length) {
                acc.uniqueKeys.push(cols);
            }
        }
        return true;
    }
    return ['KEY', 'INDEX', 'FULLTEXT', 'SPATIAL', 'CHECK'].includes(head);
};

/**
 * Parse a single item inside CREATE TABLE (...) and append it to columns/keys.
 *
 * @param {Array<Object>} rawItem
 * @param {string} sql
 * @param {Object} acc
 */
const parseCreateTableItem = (rawItem, sql, acc) => {
    let item = rawItem;
    let constraintName = null;
    if (item[0]?.upper === 'CONSTRAINT' && item.length > 2) {
        constraintName = unquoteId(item[1].value);
        item = item.slice(2);
    }
    if (parseTableConstraint(item, constraintName, acc)) {
        return;
    }
    const parsed = parseColumnDef(item, sql);
    if (parsed) {
        acc.columns.push(parsed.column);
        if (parsed.column.pk && !acc.primaryKey.some((p) => p.toLowerCase() === parsed.column.name.toLowerCase())) {
            acc.primaryKey.push(parsed.column.name);
        }
        if (parsed.fk) {
            acc.foreignKeys.push(parsed.fk);
        }
    }
};

/**
 * Parse a single CREATE TABLE statement into a Table model object.
 *
 * @param {Object} stmt
 * @param {string} sql
 * @param {string} source
 * @param {boolean} locked
 * @returns {{table: ?Object, error: ?string}}
 */
const parseCreateTableStmt = (stmt, sql, source, locked) => {
    const toks = stmt.tokens;
    let idx = toks[1]?.upper === 'TEMPORARY' ? 2 : 1;
    if (toks[idx]?.upper !== 'TABLE') {
        return {table: null, error: null};
    }
    idx++;
    if (toks[idx]?.upper === 'IF' && toks[idx + 1]?.upper === 'NOT' && toks[idx + 2]?.upper === 'EXISTS') {
        idx += 3;
    }
    const tbl = readTableName(toks, idx);
    if (!tbl) {
        return {table: null, error: 'Missing table name in CREATE TABLE'};
    }
    const parens = readTokenParens(toks, tbl.next);
    if (!parens) {
        return {table: null, error: `Unclosed CREATE TABLE ${tbl.name}`};
    }

    const acc = {columns: [], primaryKey: [], uniqueKeys: [], foreignKeys: []};
    splitByComma(parens.inner).forEach((rawItem) => parseCreateTableItem(rawItem, sql, acc));
    if (!acc.columns.length) {
        return {table: null, error: `No columns parsed in CREATE TABLE ${tbl.name}`};
    }

    const table = {
        name: tbl.name,
        locked,
        source,
        span: {start: stmt.start, end: stmt.end},
        ...acc,
        rows: [],
        totalRows: 0,
        warnings: [],
    };
    syncColumnKeyFlags(table);
    return {table, error: null};
};

/**
 * Apply ALTER TABLE ADD ... action to a mutable table.
 *
 * @param {Object} table
 * @param {Array<Object>} rest tokens after ADD
 * @param {string} sql
 */
const applyAlterAdd = (table, rest, sql) => {
    let items = rest;
    let constraintName = null;
    if (items[0]?.upper === 'CONSTRAINT' && items.length > 2) {
        constraintName = unquoteId(items[1].value);
        items = items.slice(2);
    }
    if (items[0]?.upper === 'PRIMARY' && items[1]?.upper === 'KEY') {
        const pkParens = readTokenParens(items, 2);
        if (pkParens) {
            table.primaryKey = readColumnList(pkParens.inner);
            syncColumnKeyFlags(table);
        }
        return;
    }
    if (items[0]?.upper === 'FOREIGN' && items[1]?.upper === 'KEY') {
        const fkParens = readTokenParens(items, 2);
        if (!fkParens) {
            return;
        }
        const cols = readColumnList(fkParens.inner);
        const refIdx = items.findIndex((t, i) => i > fkParens.closeIdx && t.upper === 'REFERENCES');
        const ref = refIdx >= 0 ? parseReferences(items, refIdx) : null;
        if (cols.length && ref) {
            table.foreignKeys.push({name: constraintName, columns: cols, ...ref});
            syncColumnKeyFlags(table);
        }
        return;
    }
    if (items[0]?.upper === 'UNIQUE') {
        const uqParens = readTokenParens(items, items[1]?.value === '(' ? 1 : 2);
        if (uqParens) {
            table.uniqueKeys.push(readColumnList(uqParens.inner));
            syncColumnKeyFlags(table);
        }
        return;
    }
    if (items[0]?.upper === 'COLUMN') {
        items = items.slice(1);
    }
    const parsed = parseColumnDef(items, sql);
    if (parsed) {
        table.columns.push(parsed.column);
        if (parsed.column.pk) {
            table.primaryKey.push(parsed.column.name);
        }
        if (parsed.fk) {
            table.foreignKeys.push(parsed.fk);
        }
        syncColumnKeyFlags(table);
    }
};

/**
 * Apply ALTER TABLE DROP ... action to a mutable table.
 *
 * @param {Object} table
 * @param {Array<Object>} item
 */
const applyAlterDrop = (table, item) => {
    const head2 = item[1]?.upper || '';
    if (head2 === 'PRIMARY') {
        table.primaryKey = [];
        syncColumnKeyFlags(table);
        return;
    }
    if (head2 === 'FOREIGN' && item[2]?.upper === 'KEY' && item[3]) {
        const fkName = unquoteId(item[3].value).toLowerCase();
        table.foreignKeys = table.foreignKeys.filter((f) => (f.name || '').toLowerCase() !== fkName);
        syncColumnKeyFlags(table);
        return;
    }
    const colTok = head2 === 'COLUMN' ? item[2] : item[1];
    if (!colTok) {
        return;
    }
    const target = unquoteId(colTok.value).toLowerCase();
    table.columns = table.columns.filter((c) => c.name.toLowerCase() !== target);
    table.primaryKey = table.primaryKey.filter((c) => c.toLowerCase() !== target);
    table.foreignKeys = table.foreignKeys.filter((f) => !f.columns.some((c) => c.toLowerCase() === target));
    syncColumnKeyFlags(table);
};

/**
 * Apply ALTER TABLE MODIFY / CHANGE COLUMN action to a mutable table.
 *
 * @param {Object} table
 * @param {Array<Object>} item
 * @param {string} sql
 */
const applyAlterModify = (table, item, sql) => {
    const head = item[0]?.upper || '';
    let start = item[1]?.upper === 'COLUMN' ? 2 : 1;
    let oldCol = null;
    if (head === 'CHANGE' && item[start]) {
        oldCol = unquoteId(item[start].value).toLowerCase();
        start++;
    }
    const parsed = parseColumnDef(item.slice(start), sql);
    if (!parsed) {
        return;
    }
    const matchName = oldCol || parsed.column.name.toLowerCase();
    const pos = table.columns.findIndex((c) => c.name.toLowerCase() === matchName);
    if (pos >= 0) {
        table.columns[pos] = parsed.column;
        if (parsed.column.pk && !table.primaryKey.some((p) => p.toLowerCase() === parsed.column.name.toLowerCase())) {
            table.primaryKey.push(parsed.column.name);
        }
        if (parsed.fk) {
            table.foreignKeys.push(parsed.fk);
        }
        syncColumnKeyFlags(table);
    }
};

/**
 * Apply an ALTER TABLE action item to a mutable table.
 *
 * @param {Object} table
 * @param {Array<Object>} item
 * @param {string} sql
 * @param {Map<string, Object>} byName
 */
const applyAlterAction = (table, item, sql, byName) => {
    const head = item[0]?.upper || '';
    const head2 = item[1]?.upper || '';

    if (head === 'RENAME' && (head2 === 'TO' || head2 === 'AS') && item[2]) {
        const newName = unquoteId(item[2].value);
        if (newName) {
            byName.delete(table.name.toLowerCase());
            table.name = newName;
            byName.set(newName.toLowerCase(), table);
        }
        return;
    }
    if (head === 'DROP') {
        applyAlterDrop(table, item);
    } else if (head === 'ADD') {
        applyAlterAdd(table, item.slice(1), sql);
    } else if (head === 'MODIFY' || head === 'CHANGE') {
        applyAlterModify(table, item, sql);
    }
};

/**
 * Unquote a SQL literal value for display in sample rows.
 *
 * @param {string} raw
 * @returns {string}
 */
const formatLiteral = (raw) => {
    const t = String(raw || '').trim();
    if (/^NULL$/i.test(t)) {
        return 'NULL';
    }
    if ((t.startsWith('\'') && t.endsWith('\'')) || (t.startsWith('"') && t.endsWith('"'))) {
        const q = t[0];
        return t.slice(1, -1).replace(new RegExp(`${q}${q}`, 'g'), q).replace(/\\(['"\\])/g, '$1');
    }
    return t;
};

/**
 * Parse an INSERT INTO statement, recording sample rows and insert metadata for the linter.
 *
 * @param {Object} stmt
 * @param {string} sql
 * @param {Map<string, Object>} byName
 * @param {Array<Object>} inserts
 */
const parseInsertStmt = (stmt, sql, byName, inserts) => {
    const toks = stmt.tokens;
    let idx = 1;
    if (toks[idx]?.upper === 'IGNORE') {
        idx++;
    }
    if (toks[idx]?.upper === 'INTO') {
        idx++;
    }
    const tbl = readTableName(toks, idx);
    if (!tbl) {
        return;
    }
    idx = tbl.next;
    let colOrder = null;
    if (toks[idx]?.value === '(') {
        const parens = readTokenParens(toks, idx);
        if (!parens) {
            return;
        }
        colOrder = readColumnList(parens.inner);
        idx = parens.closeIdx + 1;
    }
    if (toks[idx]?.upper !== 'VALUES') {
        return;
    }
    idx++;
    const valueCounts = [];
    const table = byName.get(tbl.name.toLowerCase());
    while (idx < toks.length) {
        if (toks[idx].value === ',') {
            idx++;
            continue;
        }
        if (toks[idx].value !== '(') {
            break;
        }
        const tuple = readTokenParens(toks, idx);
        if (!tuple) {
            break;
        }
        const vals = splitByComma(tuple.inner).map((grp) => {
            if (!grp.length) {
                return '';
            }
            return formatLiteral(sql.slice(grp[0].start, grp[grp.length - 1].end));
        });
        valueCounts.push(vals.length);
        if (table) {
            table.totalRows++;
            if (table.rows.length < MAX_SAMPLE_ROWS) {
                if (colOrder) {
                    const lowerOrder = colOrder.map((c) => c.toLowerCase());
                    table.rows.push(table.columns.map((c) => {
                        const pos = lowerOrder.indexOf(c.name.toLowerCase());
                        return pos >= 0 && pos < vals.length ? vals[pos] : 'NULL';
                    }));
                } else {
                    table.rows.push(vals);
                }
            }
        }
        idx = tuple.closeIdx + 1;
    }
    inserts.push({tableName: tbl.name, columns: colOrder, valueCounts, span: {start: stmt.start, end: stmt.end}});
};

/**
 * Handle a CREATE TABLE statement in the accumulating DDL state.
 *
 * @param {Object} stmt
 * @param {string} src
 * @param {string} sourceName
 * @param {boolean} locked
 * @param {Object} state
 */
const processCreateStmt = (stmt, src, sourceName, locked, state) => {
    const {table, error} = parseCreateTableStmt(stmt, src, sourceName, locked);
    if (error) {
        state.hasSyntaxError = true;
        state.errors.push(error);
        return;
    }
    if (!table) {
        return;
    }
    const key = table.name.toLowerCase();
    const existing = state.byName.get(key);
    if (existing) {
        if (existing.locked && !locked) {
            existing.warnings.push({code: 'locked_recreate', table: existing.name});
            return;
        }
        state.tables[state.tables.indexOf(existing)] = table;
    } else {
        state.tables.push(table);
    }
    state.byName.set(key, table);
};

/**
 * The index of the first token with one of the words, or -1.
 *
 * @param {Array<Object>} toks
 * @param {string[]} words upper case
 * @param {number} [from]
 * @returns {number}
 */
const indexOfWord = (toks, words, from = 0) => {
    for (let i = from; i < toks.length; i++) {
        if (toks[i].type === 'word' && words.includes(toks[i].upper)) {
            return i;
        }
    }
    return -1;
};

/**
 * CREATE VIEW: its name, the names of its columns and the tables it reads.
 *
 * @param {Object} stmt
 * @returns {?{name: string, columns: string[], tables: string[]}}
 */
export const parseCreateView = (stmt) => {
    const toks = stmt.tokens;
    const at = indexOfWord(toks, ['VIEW']);
    const name = at >= 0 ? readTableName(toks, at + 1) : null;
    if (!name) {
        return null;
    }
    let i = name.next;
    let columns = [];
    if (toks[i]?.value === '(') {
        const parens = readTokenParens(toks, i);
        if (parens) {
            columns = readColumnList(parens.inner);
            i = parens.closeIdx + 1;
        }
    }
    const select = indexOfWord(toks, ['SELECT'], i);
    if (select < 0) {
        return null;
    }
    // The SELECT list and the tables of FROM and JOIN at the top level.
    let depth = 0;
    let from = -1;
    const tables = [];
    for (let k = select + 1; k < toks.length; k++) {
        const t = toks[k];
        if (t.value === '(') {
            depth++;
        } else if (t.value === ')') {
            depth = Math.max(0, depth - 1);
        } else if (depth === 0 && t.type === 'word' && (t.upper === 'FROM' || t.upper === 'JOIN')) {
            if (from < 0 && t.upper === 'FROM') {
                from = k;
            }
            const tbl = readTableName(toks, k + 1);
            if (tbl && !tables.some((n) => n.toLowerCase() === tbl.name.toLowerCase())) {
                tables.push(tbl.name);
            }
        }
    }
    if (!columns.length) {
        const list = toks.slice(select + 1, from < 0 ? toks.length : from);
        columns = splitByComma(list).map((item) => {
            const as = item.findIndex((t) => t.upper === 'AS');
            const last = as >= 0 ? item[as + 1] : item[item.length - 1];
            return last ? unquoteId(last.value) : '';
        }).filter(Boolean);
    }
    return {name: name.name, columns, tables};
};

/**
 * CREATE TRIGGER, PROCEDURE or FUNCTION: what kind, its name and, for a trigger, its table, time and event.
 *
 * @param {Object} stmt
 * @returns {?{kind: string, name: string, table: string, timing: string, event: string}}
 */
export const parseCreateRoutine = (stmt) => {
    const toks = stmt.tokens;
    const at = indexOfWord(toks, ['TRIGGER', 'PROCEDURE', 'FUNCTION']);
    if (at < 0 || indexOfWord(toks, ['VIEW', 'TABLE']) >= 0 && indexOfWord(toks, ['VIEW', 'TABLE']) < at) {
        return null;
    }
    const kind = toks[at].upper.toLowerCase();
    let i = at + 1;
    if (toks[i]?.upper === 'IF' && toks[i + 1]?.upper === 'NOT' && toks[i + 2]?.upper === 'EXISTS') {
        i += 3;
    }
    const name = readTableName(toks, i);
    if (!name) {
        return null;
    }
    const out = {kind, name: name.name, table: '', timing: '', event: ''};
    if (kind === 'trigger') {
        const timing = indexOfWord(toks, ['BEFORE', 'AFTER'], name.next);
        const on = indexOfWord(toks, ['ON'], name.next);
        out.timing = timing >= 0 ? toks[timing].upper : '';
        out.event = timing >= 0 ? (toks[timing + 1]?.upper || '') : '';
        const tbl = on >= 0 ? readTableName(toks, on + 1) : null;
        out.table = tbl ? tbl.name : '';
    }
    return out;
};

/**
 * Views, triggers, procedures and functions: CREATE and DROP.
 *
 * @param {Object} stmt
 * @param {string} first first word, upper case
 * @param {string} second second word, upper case
 * @param {{sourceName: string, locked: boolean}} where
 * @param {Object} state
 * @returns {boolean} whether the statement was one of them
 */
const processObjectStmt = (stmt, first, second, {sourceName, locked}, state) => {
    if (first === 'CREATE' && indexOfWord(stmt.tokens, ['VIEW']) > 0 && indexOfWord(stmt.tokens, ['TABLE']) < 0) {
        const view = parseCreateView(stmt);
        if (view) {
            state.views = state.views.filter((v) => v.name.toLowerCase() !== view.name.toLowerCase());
            state.views.push({...view, locked, source: sourceName});
        }
        return true;
    }
    if (first === 'CREATE' && indexOfWord(stmt.tokens, ['TRIGGER', 'PROCEDURE', 'FUNCTION']) > 0
            && indexOfWord(stmt.tokens, ['TABLE']) < 0) {
        const routine = parseCreateRoutine(stmt);
        if (routine) {
            const list = routine.kind === 'trigger' ? state.triggers : state.routines;
            list.push({...routine, locked, source: sourceName});
        }
        return true;
    }
    if (first === 'DROP' && ['VIEW', 'TRIGGER', 'PROCEDURE', 'FUNCTION'].includes(second)) {
        const start = stmt.tokens[2]?.upper === 'IF' && stmt.tokens[3]?.upper === 'EXISTS' ? 4 : 2;
        const target = readTableName(stmt.tokens, start);
        const key = target ? target.name.toLowerCase() : '';
        const keep = (item) => item.name.toLowerCase() !== key;
        state.views = second === 'VIEW' ? state.views.filter(keep) : state.views;
        state.triggers = second === 'TRIGGER' ? state.triggers.filter(keep) : state.triggers;
        state.routines = ['PROCEDURE', 'FUNCTION'].includes(second) ? state.routines.filter(keep) : state.routines;
        return true;
    }

    return false;
};

/**
 * Apply one parsed SQL statement to the accumulating DDL model state.
 *
 * @param {Object} stmt
 * @param {string} src
 * @param {string} sourceName
 * @param {boolean} locked
 * @param {Object} state
 */
const processDdlStmt = (stmt, src, sourceName, locked, state) => {
    const first = stmt.tokens[0]?.upper || '';
    const second = stmt.tokens[1]?.upper || '';

    if (processObjectStmt(stmt, first, second, {sourceName, locked}, state)) {
        return;
    }
    if (first === 'CREATE' && (second === 'TABLE' || (second === 'TEMPORARY' && stmt.tokens[2]?.upper === 'TABLE'))) {
        processCreateStmt(stmt, src, sourceName, locked, state);
        return;
    }
    if (first === 'ALTER' && second === 'TABLE') {
        const tbl = readTableName(stmt.tokens, 2);
        const target = tbl ? state.byName.get(tbl.name.toLowerCase()) : null;
        if (!target) {
            return;
        }
        if (target.locked && !locked) {
            target.warnings.push({code: 'locked_alter', table: target.name});
            return;
        }
        splitByComma(stmt.tokens.slice(tbl.next)).forEach((act) => applyAlterAction(target, act, src, state.byName));
        return;
    }
    if (first === 'DROP' && second === 'TABLE') {
        const start = stmt.tokens[2]?.upper === 'IF' && stmt.tokens[3]?.upper === 'EXISTS' ? 4 : 2;
        splitByComma(stmt.tokens.slice(start)).forEach((grp) => {
            const tbl = readTableName(grp, 0);
            const target = tbl ? state.byName.get(tbl.name.toLowerCase()) : null;
            if (!target) {
                return;
            }
            if (target.locked && !locked) {
                target.warnings.push({code: 'locked_drop', table: target.name});
                return;
            }
            state.byName.delete(target.name.toLowerCase());
            const pos = state.tables.indexOf(target);
            if (pos >= 0) {
                state.tables.splice(pos, 1);
            }
        });
        return;
    }
    if (first === 'INSERT') {
        parseInsertStmt(stmt, src, state.byName, state.inserts);
    }
};

/**
 * Parse a SQL script (plus optional hidden setup) into a structured DDL model.
 *
 * @param {string} sql visible editor SQL
 * @param {Object} [options]
 * @param {string} [options.setup=''] hidden setup/prefix SQL
 * @param {boolean} [options.lockSetup=true] whether tables from setup are marked locked
 * @returns {{tables: Array<Object>, inserts: Array<Object>, errors: string[], hasSyntaxError: boolean,
 *     views: Array<Object>, triggers: Array<Object>, routines: Array<Object>}} views {name, columns, tables}, triggers
 *     {name, table, timing, event}, routines {kind, name} (procedures and functions)
 */
export const parseDdl = (sql, {setup = '', lockSetup = true} = {}) => {
    const state = {tables: [], byName: new Map(), inserts: [], errors: [], hasSyntaxError: false, views: [], triggers: [],
        routines: []};

    const processSource = (src, sourceName, locked) => {
        if (!src || !String(src).trim()) {
            return;
        }
        const {tokens, unclosedQuote, unclosedComment} = tokenizeSql(src);
        if (unclosedQuote) {
            state.hasSyntaxError = true;
            state.errors.push('Unclosed string or identifier quote');
        }
        if (unclosedComment) {
            state.hasSyntaxError = true;
            state.errors.push('Unclosed block comment');
        }
        for (const stmt of splitStatements(src, tokens)) {
            processDdlStmt(stmt, src, sourceName, locked, state);
        }
    };

    processSource(setup, 'setup', lockSetup);
    processSource(sql, 'editor', false);

    return {tables: state.tables, inserts: state.inserts, errors: state.errors, hasSyntaxError: state.hasSyntaxError,
        views: state.views, triggers: state.triggers, routines: state.routines};
};

/**
 * Whether either setup or visible SQL defines at least one table.
 *
 * @param {string} sql
 * @param {string} [setup='']
 * @returns {boolean}
 */
export const hasDdlTables = (sql, setup = '') => /\bCREATE\s+(?:TEMPORARY\s+)?TABLE\b/i.test(`${setup || ''}\n${sql || ''}`);

/**
 * Generate a formatted MariaDB/MySQL CREATE TABLE statement from a Table model.
 *
 * @param {Object} table
 * @returns {string}
 */
export const generateCreateTable = (table) => {
    const pkCols = (table.primaryKey && table.primaryKey.length)
        ? table.primaryKey
        : table.columns.filter((c) => c.pk).map((c) => c.name);
    const singlePk = pkCols.length === 1 ? pkCols[0].toLowerCase() : null;

    const lines = [];
    for (const col of table.columns) {
        const parts = [`    ${quoteId(col.name)}`, col.type || 'INT'];
        if (col.notNull && col.name.toLowerCase() !== singlePk) {
            parts.push('NOT NULL');
        }
        if (col.autoIncrement) {
            parts.push('AUTO_INCREMENT');
        }
        if (col.unique && col.name.toLowerCase() !== singlePk) {
            parts.push('UNIQUE');
        }
        if (col.defaultValue !== null && col.defaultValue !== undefined && col.defaultValue !== '') {
            parts.push(`DEFAULT ${col.defaultValue}`);
        }
        if (singlePk && col.name.toLowerCase() === singlePk) {
            parts.push('PRIMARY KEY');
        }
        lines.push(parts.join(' '));
    }

    if (pkCols.length > 1) {
        lines.push(`    PRIMARY KEY (${pkCols.map(quoteId).join(', ')})`);
    }

    (table.uniqueKeys || []).forEach((uq) => {
        if (uq.length > 1) {
            lines.push(`    UNIQUE (${uq.map(quoteId).join(', ')})`);
        }
    });

    (table.foreignKeys || []).forEach((fk) => {
        const cols = (fk.columns || []).map(quoteId).join(', ');
        const refCols = (fk.refColumns || []).map(quoteId).join(', ');
        if (!cols || !fk.refTable || !refCols) {
            return;
        }
        let line = `    FOREIGN KEY (${cols}) REFERENCES ${quoteId(fk.refTable)} (${refCols})`;
        if (fk.onDelete) {
            line += ` ON DELETE ${fk.onDelete}`;
        }
        if (fk.onUpdate) {
            line += ` ON UPDATE ${fk.onUpdate}`;
        }
        lines.push(line);
    });

    return `CREATE TABLE ${quoteId(table.name)} (\n${lines.join(',\n')}\n);`;
};

/**
 * Find the character span of a CREATE TABLE statement by table name in a SQL script.
 *
 * @param {string} sql
 * @param {string} tableName
 * @returns {?{start: number, end: number}}
 */
const findCreateSpan = (sql, tableName) => {
    const {tables} = parseDdl(sql, {lockSetup: false});
    const low = tableName.toLowerCase();
    const found = tables.find((t) => t.name.toLowerCase() === low && t.span);
    return found ? found.span : null;
};

/**
 * Surgically replace a single CREATE TABLE statement in sql, preserving all other statements and comments byte-for-byte.
 *
 * @param {string} sql
 * @param {string} originalName
 * @param {Object} updatedTable
 * @returns {{sql: string, range: ?{start: number, end: number}, replacement: string}}
 */
export const applyTableUpdate = (sql, originalName, updatedTable) => {
    const src = String(sql || '');
    const replacement = generateCreateTable(updatedTable);
    const span = findCreateSpan(src, originalName);
    if (!span) {
        return applyTableCreate(src, updatedTable);
    }
    const nextSql = src.slice(0, span.start) + replacement + src.slice(span.end);
    return {sql: nextSql, range: span, replacement};
};

/**
 * Insert a new CREATE TABLE statement right after the last DDL statement (before INSERT/SELECT) or at the end.
 *
 * @param {string} sql
 * @param {Object} newTable
 * @returns {{sql: string, range: {start: number, end: number}, replacement: string}}
 */
export const applyTableCreate = (sql, newTable) => {
    const src = String(sql || '');
    const ddl = generateCreateTable(newTable);
    const {tokens} = tokenizeSql(src);
    const stmts = splitStatements(src, tokens);
    let lastDdlEnd = -1;
    for (const stmt of stmts) {
        const first = stmt.tokens[0]?.upper || '';
        if (first === 'CREATE' || first === 'ALTER' || first === 'DROP') {
            lastDdlEnd = stmt.end;
        }
    }
    if (lastDdlEnd >= 0) {
        const prefix = '\n\n';
        const replacement = prefix + ddl;
        return {
            sql: src.slice(0, lastDdlEnd) + replacement + src.slice(lastDdlEnd),
            range: {start: lastDdlEnd, end: lastDdlEnd},
            replacement,
        };
    }
    if (!src.trim()) {
        return {sql: `${ddl}\n`, range: {start: 0, end: src.length}, replacement: `${ddl}\n`};
    }
    const replacement = `${ddl}\n\n`;
    return {sql: replacement + src, range: {start: 0, end: 0}, replacement};
};

/**
 * Remove a CREATE TABLE statement from sql while preserving surrounding statements and comments.
 *
 * @param {string} sql
 * @param {string} tableName
 * @returns {{sql: string, range: ?{start: number, end: number}, replacement: string}}
 */
export const applyTableDelete = (sql, tableName) => {
    const src = String(sql || '');
    const span = findCreateSpan(src, tableName);
    if (!span) {
        return {sql: src, range: null, replacement: ''};
    }
    let start = span.start;
    let end = span.end;
    while (end < src.length && (src[end] === ' ' || src[end] === '\t')) {
        end++;
    }
    if (src[end] === '\r' && src[end + 1] === '\n') {
        end += 2;
    } else if (src[end] === '\n') {
        end++;
    }
    if (start > 0 && src[start - 1] === '\n' && end < src.length && src[end] === '\n') {
        end++;
    }
    return {sql: src.slice(0, start) + src.slice(end), range: {start, end}, replacement: ''};
};

/**
 * Strip any legacy @er-layout comment before sending SQL to the runner.
 *
 * @param {string} sql
 * @returns {string}
 */
export const stripLayoutComments = (sql) => String(sql || '').replace(/^--\s*@er-layout\s+[^\r\n]*\r?\n?/gim, '');

/**
 * Parse a compact layout string "table1:10,20;table2:300,20" into a map of coordinates.
 *
 * @param {string} raw
 * @returns {Object<string, {x: number, y: number}>}
 */
export const parseLayoutMap = (raw) => {
    const text = String(raw || '').trim();
    const match = text.match(LAYOUT_COMMENT_RE);
    const body = match ? match[1] : text;
    const map = {};
    if (!body) {
        return map;
    }
    body.split(';').forEach((entry) => {
        const parts = entry.trim().split(':');
        if (parts.length !== 2) {
            return;
        }
        const coords = parts[1].split(',').map(Number);
        if (parts[0] && coords.length === 2 && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
            map[parts[0].trim().toLowerCase()] = {x: Math.round(coords[0]), y: Math.round(coords[1])};
        }
    });
    return map;
};

/**
 * Serialize a layout coordinate map into a compact string "table1:10,20;table2:300,20".
 *
 * @param {Object<string, {x: number, y: number}>} map
 * @returns {string}
 */
export const serializeLayoutMap = (map) => Object.entries(map || {})
    .filter(([, pos]) => pos && Number.isFinite(pos.x) && Number.isFinite(pos.y))
    .map(([name, pos]) => `${name}:${Math.round(pos.x)},${Math.round(pos.y)}`)
    .join(';');

/**
 * Format a JS string value into a SQL literal for INSERT INTO generation.
 *
 * @param {string} val
 * @param {string} [colType='']
 * @returns {string}
 */
const toSqlValue = (val, colType = '') => {
    const t = String(val ?? '').trim();
    if (t === '' || /^NULL$/i.test(t)) {
        return 'NULL';
    }
    if (/^(?:INT|BIGINT|SMALLINT|TINYINT|DECIMAL|NUMERIC|FLOAT|DOUBLE|BOOLEAN|BOOL)\b/i.test(colType) &&
            /^-?\d+(?:\.\d+)?$/.test(t)) {
        return t;
    }
    return `'${t.replace(/'/g, "''")}'`;
};

/**
 * Replace or append INSERT INTO statements for a given table while preserving all other SQL.
 *
 * @param {string} sql
 * @param {Object} table
 * @param {Array<Array<string>>} rows
 * @returns {string}
 */
export const replaceTableInserts = (sql, table, rows) => {
    const src = String(sql || '');
    const {tokens} = tokenizeSql(src);
    const stmts = splitStatements(src, tokens);
    const targetLow = table.name.toLowerCase();
    const matchingSpans = [];

    for (const stmt of stmts) {
        if (stmt.tokens[0]?.upper !== 'INSERT') {
            continue;
        }
        let idx = 1;
        if (stmt.tokens[idx]?.upper === 'IGNORE') {
            idx++;
        }
        if (stmt.tokens[idx]?.upper === 'INTO') {
            idx++;
        }
        const tbl = readTableName(stmt.tokens, idx);
        if (tbl && tbl.name.toLowerCase() === targetLow) {
            matchingSpans.push({start: stmt.start, end: stmt.end});
        }
    }

    const validRows = (rows || []).filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
    let insertSql = '';
    if (validRows.length) {
        const colNames = table.columns.map((c) => quoteId(c.name)).join(', ');
        const tuples = validRows.map((row) => {
            const vals = table.columns.map((col, i) => toSqlValue(row[i], col.type));
            return `    (${vals.join(', ')})`;
        });
        insertSql = `INSERT INTO ${quoteId(table.name)} (${colNames}) VALUES\n${tuples.join(',\n')};`;
    }

    if (matchingSpans.length) {
        let out = src;
        for (let i = matchingSpans.length - 1; i >= 1; i--) {
            let end = matchingSpans[i].end;
            if (out[end] === '\n') {
                end++;
            }
            out = out.slice(0, matchingSpans[i].start) + out.slice(end);
        }
        const first = matchingSpans[0];
        return out.slice(0, first.start) + insertSql + out.slice(first.end);
    }
    if (!insertSql) {
        return src;
    }
    const sep = src.trim() ? '\n\n' : '';
    return `${src.trimEnd()}${sep}${insertSql}\n`;
};

/**
 * Collect table aliases from FROM / JOIN clauses.
 *
 * @param {Array<Object>} code
 * @param {Set<string>} tableSet
 * @returns {{tables: Set<string>, aliases: Map<string, string>}}
 */
const collectQueryAliases = (code, tableSet) => {
    const tables = new Set();
    const aliases = new Map();
    for (let i = 0; i < code.length; i++) {
        if (code[i].upper !== 'FROM' && code[i].upper !== 'JOIN') {
            continue;
        }
        const tbl = readTableName(code, i + 1);
        if (!tbl) {
            continue;
        }
        const low = tbl.name.toLowerCase();
        if (tableSet.size && !tableSet.has(low)) {
            continue;
        }
        tables.add(low);
        aliases.set(low, low);
        const nextIdx = code[tbl.next]?.upper === 'AS' ? tbl.next + 1 : tbl.next;
        const aliasTok = code[nextIdx];
        if (aliasTok && (aliasTok.type === 'word' || aliasTok.type === 'ident') && !RESERVED_WORDS.has(aliasTok.upper)) {
            aliases.set(unquoteId(aliasTok.value).toLowerCase(), low);
        }
    }
    return {tables, aliases};
};

/**
 * Extract referenced tables, columns and JOIN edges from SELECT/UPDATE/DELETE queries for ER diagram highlighting.
 *
 * @param {string} sql
 * @param {Array<Object>} knownTables
 * @returns {{tables: Set<string>, columns: Set<string>, joins: Array<{leftTable: string, leftCol: string,
 *     rightTable: string, rightCol: string}>}}
 */
export const extractQueryJoins = (sql, knownTables = []) => {
    const columns = new Set();
    const joins = [];
    const tableSet = new Set(knownTables.map((t) => t.name.toLowerCase()));
    const {tokens} = tokenizeSql(sql);
    const code = tokens.filter((t) => t.type !== 'comment');
    const {tables, aliases} = collectQueryAliases(code, tableSet);

    for (let i = 0; i + 2 < code.length; i++) {
        if (code[i + 1].value !== '.' || (code[i].type !== 'word' && code[i].type !== 'ident')) {
            continue;
        }
        const tblLow = aliases.get(unquoteId(code[i].value).toLowerCase());
        const colLow = unquoteId(code[i + 2].value).toLowerCase();
        if (!tblLow || !colLow || colLow === '*') {
            continue;
        }
        columns.add(`${tblLow}.${colLow}`);
        if (code[i + 3]?.value === '=' && i + 6 < code.length && code[i + 5]?.value === '.') {
            const rightTbl = aliases.get(unquoteId(code[i + 4].value).toLowerCase());
            const rightCol = unquoteId(code[i + 6].value).toLowerCase();
            if (rightTbl && rightCol) {
                columns.add(`${rightTbl}.${rightCol}`);
                joins.push({leftTable: tblLow, leftCol: colLow, rightTable: rightTbl, rightCol});
            }
        }
    }

    return {tables, columns, joins};
};

/**
 * Normalize a SQL column type to a base family for FK/PK compatibility checks.
 *
 * @param {string} type
 * @returns {string}
 */
const baseTypeFamily = (type) => {
    const clean = String(type || '').toUpperCase().replace(/\([^)]*\)/g, '').trim().split(/\s+/)[0];
    if (['INT', 'INTEGER', 'MEDIUMINT', 'SMALLINT', 'TINYINT', 'BIGINT'].includes(clean)) {
        return 'INT';
    }
    if (['VARCHAR', 'CHAR', 'TEXT', 'TINYTEXT', 'MEDIUMTEXT', 'LONGTEXT'].includes(clean)) {
        return 'TEXT';
    }
    if (['DECIMAL', 'NUMERIC', 'FLOAT', 'DOUBLE', 'REAL'].includes(clean)) {
        return 'NUM';
    }
    return clean;
};

/**
 * Lint a single table for PK, VARCHAR length and FK type compatibility issues.
 *
 * @param {Object} table
 * @param {Map<string, Object>} byName
 * @param {Array<Object>} warnings
 */
const lintTable = (table, byName, warnings) => {
    (table.warnings || []).forEach((w) => warnings.push({table: table.name, code: w.code, detail: table.name}));
    if (!table.primaryKey || !table.primaryKey.length) {
        warnings.push({table: table.name, code: 'missing_pk', detail: table.name});
    }
    table.columns.forEach((col) => {
        if (/^VARCHAR$/i.test(col.type.trim())) {
            warnings.push({table: table.name, code: 'varchar_no_length', detail: col.name});
        }
    });
    (table.foreignKeys || []).forEach((fk) => {
        const refTable = byName.get((fk.refTable || '').toLowerCase());
        if (!refTable) {
            warnings.push({table: table.name, code: 'fk_missing_table', detail: fk.refTable});
            return;
        }
        fk.columns.forEach((colName, idx) => {
            const refColName = fk.refColumns[idx] || fk.refColumns[0];
            const col = table.columns.find((c) => c.name.toLowerCase() === colName.toLowerCase());
            const refCol = refTable.columns.find((c) => c.name.toLowerCase() === (refColName || '').toLowerCase());
            if (col && refCol && baseTypeFamily(col.type) !== baseTypeFamily(refCol.type)) {
                warnings.push({
                    table: table.name,
                    code: 'fk_type_mismatch',
                    detail: `${col.name} (${col.type}) -> ${refTable.name}.${refCol.name} (${refCol.type})`,
                });
            }
        });
    });
};

/**
 * Lint INSERT statements against the parsed table columns.
 *
 * @param {Array<Object>} inserts
 * @param {Map<string, Object>} byName
 * @param {Array<Object>} warnings
 */
const lintInserts = (inserts, byName, warnings) => {
    for (const ins of inserts) {
        const table = byName.get(ins.tableName.toLowerCase());
        if (!table) {
            warnings.push({table: ins.tableName, code: 'insert_mismatch', detail: ins.tableName});
            continue;
        }
        if (ins.columns) {
            const known = new Set(table.columns.map((c) => c.name.toLowerCase()));
            const missing = ins.columns.find((c) => !known.has(c.toLowerCase()));
            if (missing) {
                warnings.push({table: table.name, code: 'insert_mismatch', detail: missing});
            } else if (ins.valueCounts.some((n) => n !== ins.columns.length)) {
                warnings.push({table: table.name, code: 'insert_mismatch', detail: table.name});
            }
        } else if (ins.valueCounts.some((n) => n !== table.columns.length)) {
            warnings.push({table: table.name, code: 'insert_mismatch', detail: table.name});
        }
    }
};

/**
 * Lint a parsed DDL model for common relational design issues.
 *
 * @param {{tables: Array<Object>, inserts: Array<Object>}} model
 * @returns {Array<{table: string, code: string, detail: string}>}
 */
export const lintSchema = (model) => {
    const warnings = [];
    const byName = new Map();
    (model.tables || []).forEach((t) => byName.set(t.name.toLowerCase(), t));
    (model.tables || []).forEach((t) => lintTable(t, byName, warnings));

    // Detect circular FK references using DFS.
    const state = new Map();
    const visit = (name) => {
        state.set(name, 1);
        const table = byName.get(name);
        for (const fk of (table?.foreignKeys || [])) {
            const next = (fk.refTable || '').toLowerCase();
            if (!byName.has(next) || next === name) {
                continue;
            }
            if (state.get(next) === 1) {
                warnings.push({table: table.name, code: 'circular_fk', detail: `${table.name} -> ${fk.refTable}`});
            } else if (!state.get(next)) {
                visit(next);
            }
        }
        state.set(name, 2);
    };
    for (const name of byName.keys()) {
        if (!state.get(name)) {
            visit(name);
        }
    }

    lintInserts(model.inserts || [], byName, warnings);
    return warnings;
};
