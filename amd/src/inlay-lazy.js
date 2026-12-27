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
 * Grey hints in the code (Monaco inlay hints), for beginners:
 *
 * - the names of the parameters in a call of a function of the same program: f(3, 4) shows "a:" and "b:" before the
 *   arguments (Python, JavaScript, TypeScript, C, C++, Java, C#);
 * - the types the code leaves out (var, auto, parameters of lambdas) in C#, Java, C and C++, from the language services
 *   of the CodeLab runner (tiny_codelab/langservice): "var list: List<int> = ...";
 * - while a program is followed step by step: the values of the variables of the line that runs next, at its end.
 *
 * The parsing is simple on purpose (one definition per function name, no overloads); when it is not sure it shows
 * nothing. The functions are pure, so they have node tests; the registration is the only part that needs Monaco.
 *
 * @module     tiny_codelab/inlay-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const LANGUAGES = ['python', 'javascript', 'typescript', 'c', 'cpp', 'java', 'csharp'];
const CLIKE = ['c', 'cpp', 'java', 'csharp'];
const NOT_A_TYPE = new Set(['return', 'else', 'new', 'throw', 'delete', 'case', 'goto', 'if', 'while', 'for', 'switch',
    'do', 'catch', 'using', 'await', 'yield', 'in', 'is', 'not', 'and', 'or', 'print', 'elif', 'lambda', 'def', 'class']);
const MAX_ARGS = 8;
const ARROW = new RegExp('^\\s*(?:export\\s+)?(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*[=]\\s*(?:async\\s+)?' +
    '\\(([^)]*)\\)\\s*(?::[^=]+)?[=]>');
const CDEF = new RegExp('^\\s*(?:(?:public|private|protected|static|final|virtual|inline|const|extern|unsigned|override)\\s+)*' +
    '(?:[A-Za-z_][\\w:<>,\\[\\]]*[\\s*&]+)([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*(?:const\\s*)?(?:\\{.*|;|)$');

/**
 * A line with the contents of strings and comments replaced by spaces (same length), so that quotes and brackets
 * inside them are not read as code.
 *
 * @param {string} line
 * @param {string} lang
 * @returns {string}
 */
export const mask = (line, lang) => {
    const hash = lang === 'python';
    let out = '';
    let quote = '';
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) {
            if (ch === '\\') {
                out += '  ';
                i++;
            } else if (ch === quote) {
                quote = '';
                out += ch;
            } else {
                out += ' ';
            }
        } else if (ch === '"' || ch === "'" || (ch === '`' && !hash)) {
            quote = ch;
            out += ch;
        } else if ((hash && ch === '#') || (!hash && ch === '/' && line[i + 1] === '/')) {
            out += ' '.repeat(line.length - i);
            break;
        } else {
            out += ch;
        }
    }
    return out;
};

/**
 * Split text on the commas that are not inside brackets.
 *
 * @param {string} text
 * @returns {Array<{text: string, start: number}>} the pieces and where each starts in the text
 */
const splitArguments = (text) => {
    const pieces = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i <= text.length; i++) {
        const ch = text[i];
        if (ch === undefined || (ch === ',' && depth === 0)) {
            pieces.push({text: text.slice(start, i), start});
            start = i + 1;
        } else if ('([{'.includes(ch)) {
            depth++;
        } else if (')]}'.includes(ch)) {
            depth--;
        }
    }
    return pieces;
};

/**
 * The name of a parameter in a list of parameters of a definition, or '' when it has none worth a hint.
 *
 * @param {string} param one parameter as written: "int a", "a: int = 3", "*args", "String[] names"
 * @param {string} lang
 * @returns {string}
 */
const parameterName = (param, lang) => {
    let text = param.trim();
    if (!text || text.startsWith('*') || text.startsWith('...') || text === '/') {
        return '';
    }
    text = text.replace(/[=].*$/, '').trim();
    if (lang === 'python' || lang === 'javascript' || lang === 'typescript') {
        text = text.replace(/[:?].*$/, '').trim();
        return /^[A-Za-z_$][\w$]*$/.test(text) && text !== 'self' && text !== 'cls' ? text : '';
    }
    const match = text.match(/([A-Za-z_]\w*)\s*(\[\s*\d*\s*\])*$/);
    return match && text.includes(' ') || (match && /[*&]/.test(text)) ? match[1] : '';
};

/**
 * Where the parameters of the functions of a program are, by function name.
 *
 * @param {string[]} masked the masked lines
 * @param {string} lang
 * @returns {Map<string, string[]>} names of the parameters; a name defined twice (overloads) is dropped
 */
export const definitions = (masked, lang) => {
    const found = new Map();
    const dropped = new Set();
    const add = (name, params) => {
        const names = params.map((p) => parameterName(p, lang));
        // A prototype and its definition are the same function; two different lists are overloads.
        if (found.has(name) && found.get(name).join() === names.join()) {
            return;
        }
        if (found.has(name) || dropped.has(name)) {
            found.delete(name);
            dropped.add(name);
            return;
        }
        found.set(name, names);
    };
    masked.forEach((line) => {
        let match = null;
        if (lang === 'python') {
            match = line.match(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
        } else if (lang === 'javascript' || lang === 'typescript') {
            match = line.match(/^\s*(?:export\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/)
                || line.match(ARROW);
        } else if (CLIKE.includes(lang)) {
            match = line.match(CDEF);
            if (match && (NOT_A_TYPE.has(match[1]) || /^\s*(return|else|new|throw|delete|case|goto)\b/.test(line))) {
                match = null;
            }
        }
        if (match) {
            add(match[1], match[2].trim() === '' ? [] : splitArguments(match[2]).map((p) => p.text));
        }
    });
    return found;
};

/**
 * The hints for the names of the parameters of the calls in a program.
 *
 * @param {string} lang Monaco language id
 * @param {string} code the program
 * @returns {Array<{line: number, column: number, label: string}>} line and column count from 1, before the argument
 */
export const parameterHints = (lang, code) => {
    if (!LANGUAGES.includes(lang)) {
        return [];
    }
    const masked = String(code).replace(/\r\n?/g, '\n').split('\n').map((line) => mask(line, lang));
    const defs = definitions(masked, lang);
    if (!defs.size) {
        return [];
    }
    const hints = [];
    const definition = lang === 'python' ? /^\s*(?:async\s+)?def\s/ : null;
    masked.forEach((line, index) => {
        if (definition?.test(line)) {
            return;
        }
        const callee = /(?<![\w$.])()([A-Za-z_$][\w$]*)\s*\(/g;
        let match;
        while ((match = callee.exec(line)) !== null) {
            const params = defs.get(match[2]);
            const open = match.index + match[0].length;
            if (!params || params.length < 2 || NOT_A_TYPE.has(match[2])) {
                continue;
            }
            // The line of the definition itself (C-like: a type before the name) is not a call.
            const before = line.slice(0, match.index + match[1].length).trim();
            if (CLIKE.includes(lang) && /^(?:[A-Za-z_][\w:<>,[\]]*[\s*&]+)+$/.test(`${before} `) && before !== '' &&
                !NOT_A_TYPE.has(before.split(/\s+/).pop())) {
                continue;
            }
            if (/\bfunction\s*\*?\s*$/.test(before)) {
                continue;
            }
            // The arguments, up to the closing bracket on the same line.
            let depth = 1;
            let close = open;
            while (close < line.length && depth > 0) {
                if ('([{'.includes(line[close])) {
                    depth++;
                } else if (')]}'.includes(line[close])) {
                    depth--;
                }
                close++;
            }
            if (depth !== 0) {
                continue;
            }
            const args = splitArguments(line.slice(open, close - 1));
            if (args.length > MAX_ARGS) {
                continue;
            }
            args.forEach((arg, i) => {
                const name = params[i];
                const text = arg.text.trim();
                const keyword = lang === 'python' && /^[A-Za-z_]\w*\s*=(?!=)/.test(text);
                if (!name || !text || keyword || text === name || text.startsWith('*') || text.startsWith('...')) {
                    return;
                }
                const column = open + arg.start + (arg.text.length - arg.text.trimStart().length) + 1;
                hints.push({line: index + 1, column, label: `${name}:`});
            });
        }
    });
    return hints;
};

/**
 * The variables of the line that runs next, with their values, as one text for the end of the line.
 *
 * @param {string} lang
 * @param {string} lineText the line of the code
 * @param {?Object<string, string>} values the variables of the shown step
 * @returns {string} empty when no variable of the line has a value
 */
export const valuesText = (lang, lineText, values) => {
    if (!values) {
        return '';
    }
    const seen = new Set();
    const parts = [];
    const masked = mask(String(lineText), lang);
    const word = /(^|[^\w$.])([A-Za-z_$][\w$]*)/g;
    let match;
    while ((match = word.exec(masked)) !== null) {
        const name = match[2];
        if (!seen.has(name) && Object.prototype.hasOwnProperty.call(values, name)) {
            seen.add(name);
            parts.push(`${name} = ${String(values[name]).replace(/\s+/g, ' ').slice(0, 40)}`);
        }
    }
    return parts.join(', ');
};

/** Where a program of a language may leave out a type. */
const UNTYPED = {csharp: /\bvar\b|[=]>/, java: /\bvar\b|->/, c: /\bauto\b/, cpp: /\bauto\b/};

/**
 * Whether a program leaves out a type, so that it is worth asking the language service for them.
 *
 * @param {string} lang Monaco language id
 * @param {string[]} lines
 * @returns {boolean}
 */
export const leavesTypesOut = (lang, lines) => Object.prototype.hasOwnProperty.call(UNTYPED, lang) &&
    lines.some((line) => UNTYPED[lang].test(mask(line, lang)));

/**
 * The type hints of an earlier version of a program that still hold: those of the unchanged lines above and below the
 * change, moved with their lines. The rest wait for the next answer of the service.
 *
 * @param {Array<{line: number, column: number, label: string}>} items
 * @param {string[]} before the lines the hints were made for
 * @param {string[]} after the lines now
 * @returns {Array<{line: number, column: number, label: string}>}
 */
export const keptTypes = (items, before, after) => {
    const shorter = Math.min(before.length, after.length);
    let top = 0;
    while (top < shorter && before[top] === after[top]) {
        top++;
    }
    let bottom = 0;
    while (bottom < shorter - top && before[before.length - 1 - bottom] === after[after.length - 1 - bottom]) {
        bottom++;
    }
    const moved = after.length - before.length;
    return items.filter((t) => t.line <= top || t.line > before.length - bottom)
        .map((t) => (t.line <= top ? t : Object.assign({}, t, {line: t.line + moved})));
};

/**
 * The type hints of a model as Monaco shows them. The provider is only asked while the reader shows the hints, so it is
 * also the place that asks for types: monaco.codelabWantTypes(model) of tiny_codelab/intellisense.
 *
 * @param {Object} monaco
 * @param {Object} model
 * @param {Object} range the lines on the screen
 * @returns {Object[]}
 */
const typeHints = (monaco, model, range) => {
    monaco.codelabWantTypes?.(model);
    const types = model.codelabTypes;
    if (!types || types.lang !== model.getLanguageId()) {
        return [];
    }
    return keptTypes(types.items, types.lines, model.getLinesContent())
        .filter((t) => t.line >= range.startLineNumber && t.line <= range.endLineNumber)
        .map((t) => ({
            position: {lineNumber: t.line, column: t.column},
            label: t.label,
            kind: monaco.languages.InlayHintKind.Type,
        }));
};

/**
 * Register the hints in a Monaco instance (once per frame). What a model shows is in model.codelab:
 * {help: boolean, values: ?Object<string, string>, line: ?number}. A change of the shown step is told with
 * monaco.codelabInlayRefresh().
 *
 * @param {Object} monaco
 */
export const registerInlay = (monaco) => {
    if (monaco.codelabInlayRefresh || !monaco.languages.registerInlayHintsProvider) {
        return;
    }
    const listeners = new Set();
    monaco.codelabInlayRefresh = () => listeners.forEach((fn) => fn());
    const provider = {
        onDidChangeInlayHints: (fn) => {
            listeners.add(fn);
            return {dispose: () => listeners.delete(fn)};
        },
        provideInlayHints: (model, range) => {
            const state = model.codelab || {};
            const lang = model.getLanguageId();
            const hints = [];
            if (state.help) {
                parameterHints(lang, model.getValue()).forEach((hint) => {
                    if (hint.line >= range.startLineNumber && hint.line <= range.endLineNumber) {
                        hints.push({
                            position: {lineNumber: hint.line, column: hint.column},
                            label: hint.label,
                            kind: monaco.languages.InlayHintKind.Parameter,
                            paddingRight: true,
                        });
                    }
                });
                hints.push(...typeHints(monaco, model, range));
            }
            if (state.line && state.values && state.line <= model.getLineCount()) {
                const text = valuesText(lang, model.getLineContent(state.line), state.values);
                if (text) {
                    hints.push({
                        position: {lineNumber: state.line, column: model.getLineMaxColumn(state.line)},
                        label: text,
                        kind: monaco.languages.InlayHintKind.Type,
                        paddingLeft: true,
                    });
                }
            }
            return {hints, dispose: () => null};
        },
    };
    LANGUAGES.forEach((id) => monaco.languages.registerInlayHintsProvider(id, provider));
};
