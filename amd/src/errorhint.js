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
 * Explanations of common beginner errors in Python, Java and C#, like tiny_codelab/compilehint for GCC and Clang and
 * tiny_codelab/sqlhint for MariaDB: the error of the compiler or of the run, the line in the editor and a short tip.
 *
 * The language is found from the output itself (a Python traceback, javac and java messages, csc/mcs codes and .NET
 * exceptions), so the console can use it without knowing the language of the run; a known language narrows the search.
 *
 * @module     tiny_codelab/errorhint
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';
import {component} from './common';
import {appendFormatted, lineBadge} from './compilehint-lazy';

/**
 * Python errors: the exception type, an optional test of its message and the key of the explanation (err_py_<key>).
 * More specific entries come first.
 *
 * @type {Array<{key: string, type: RegExp, msg?: RegExp}>}
 */
export const PYTHON = [
    {key: 'indent_expected', type: /^IndentationError$/, msg: /expected an indented block/i},
    {key: 'indent_unexpected', type: /^IndentationError$/, msg: /unexpected indent/i},
    {key: 'indent_unindent', type: /^(?:IndentationError|TabError)$/},
    {key: 'missing_colon', type: /^SyntaxError$/, msg: /expected ':'/i},
    {key: 'unterminated_string', type: /^SyntaxError$/, msg: /unterminated (?:triple-quoted )?string|EOL while scanning/i},
    {key: 'unclosed_bracket', type: /^SyntaxError$/, msg: /was never closed|unexpected EOF while parsing|does not match/i},
    {key: 'assign_compare', type: /^SyntaxError$/, msg: /Maybe you meant '=='|cannot assign to/i},
    {key: 'syntax', type: /^SyntaxError$/},
    {key: 'unbound_local', type: /^UnboundLocalError$/},
    {key: 'name', type: /^NameError$/},
    {key: 'index', type: /^IndexError$/},
    {key: 'key', type: /^KeyError$/},
    {key: 'attribute', type: /^AttributeError$/},
    {key: 'type_concat', type: /^TypeError$/, msg: /can only concatenate|unsupported operand type/i},
    {key: 'type_args', type: /^TypeError$/, msg: /positional argument|required (?:positional|keyword)|takes no arguments/i},
    {key: 'type_not_callable', type: /^TypeError$/, msg: /not callable|not subscriptable|not iterable/i},
    {key: 'value_int', type: /^ValueError$/, msg: /invalid literal for (?:int|float)\(\)|could not convert string/i},
    {key: 'zero_division', type: /^ZeroDivisionError$/},
    {key: 'recursion', type: /^RecursionError$/},
    {key: 'eof', type: /^EOFError$/},
];

/**
 * Java compiler messages (javac) and exceptions of a run (java), with the key of the explanation (err_java_<key>).
 *
 * @type {Array<{key: string, re: RegExp}>}
 */
export const JAVA = [
    {key: 'semicolon', re: /^';' expected/},
    {key: 'paren', re: /^'[)\]]' expected/},
    {key: 'eof_parse', re: /reached end of file while parsing/},
    {key: 'unclosed_string', re: /unclosed (?:string|character) literal/},
    {key: 'symbol', re: /cannot find symbol/},
    {key: 'lossy', re: /possible lossy conversion/},
    {key: 'incompatible', re: /incompatible types/},
    {key: 'public_class', re: /is public, should be declared in a file named/},
    {key: 'missing_return', re: /missing return statement/},
    {key: 'not_initialized', re: /might not have been initialized/},
    {key: 'already_defined', re: /is already defined in/},
    {key: 'non_static', re: /non-static .+ cannot be referenced from a static context/},
    {key: 'args_mismatch', re: /cannot be applied to given types|no suitable (?:method|constructor) found/},
    {key: 'npe', re: /java\.lang\.NullPointerException/},
    {key: 'index_bounds', re: /(?:Array|String)?IndexOutOfBoundsException/},
    {key: 'arithmetic', re: /java\.lang\.ArithmeticException/},
    {key: 'number_format', re: /NumberFormatException|InputMismatchException/},
    {key: 'no_input', re: /NoSuchElementException/},
    {key: 'stack_overflow', re: /java\.lang\.StackOverflowError/},
];

/**
 * C# compiler codes (csc, mcs) and .NET exceptions, with the key of the explanation (err_cs_<key>).
 *
 * @type {Array<{key: string, re: RegExp}>}
 */
export const CSHARP = [
    {key: 'semicolon', re: /\bCS1002\b/},
    {key: 'brace', re: /\bCS1513\b/},
    {key: 'paren', re: /\bCS1026\b/},
    {key: 'newline_const', re: /\bCS1010\b/},
    {key: 'name', re: /\bCS0103\b/},
    {key: 'convert', re: /\bCS0029\b/},
    {key: 'explicit', re: /\bCS0266\b/},
    {key: 'return_paths', re: /\bCS0161\b/},
    {key: 'unassigned', re: /\bCS0165\b/},
    {key: 'already_defined', re: /\bCS0128\b/},
    {key: 'static', re: /\bCS0120\b/},
    {key: 'no_member', re: /\bCS(?:1061|0117)\b/},
    {key: 'type_not_found', re: /\bCS0246\b/},
    {key: 'overload', re: /\bCS1501\b/},
    {key: 'null_ref', re: /System\.NullReferenceException/},
    {key: 'index_range', re: /System\.(?:IndexOutOfRange|ArgumentOutOfRange)Exception/},
    {key: 'divide_zero', re: /System\.DivideByZeroException/},
    {key: 'format', re: /System\.FormatException/},
    {key: 'arg_null', re: /System\.ArgumentNullException/},
    {key: 'stack_overflow', re: /System\.StackOverflowException|^Stack overflow\b/},
];

/**
 * Whether a run that took too long gets the explanation of Node.js: a program also runs while a timer or a server is
 * left open, without any endless loop.
 *
 * @param {string} status of the run
 * @param {string} lang
 * @returns {boolean}
 */
export const waitsTooLong = (status, lang) => status === 'time' && (lang === 'javascript' || lang === 'typescript');

/**
 * The explanation of a Node.js program that took too long.
 *
 * @returns {Promise<HTMLElement>}
 */
export const renderTimeHint = async() => {
    const [text] = await getStrings([{key: 'timehint_node', component}]);
    const note = document.createElement('div');
    note.className = 'alert alert-info py-1 px-2 mt-2 mb-1 small';
    note.textContent = text;
    return note;
};

/** Explanations that name something from the message (a variable, a method, an attribute). */
const WITH_SUBJECT = new Set(['py_name', 'py_attribute', 'java_symbol', 'cs_name']);

/** Languages of the runner with explanations here, and the prefix of their string keys. */
export const LANGUAGES = {python: 'py', java: 'java', csharp: 'cs'};

/** Default number of explanations shown at once. */
const MAX_HINTS = 3;

/**
 * Python: the error of a traceback (the last line that names an exception), with the line of the last frame.
 *
 * @param {string[]} lines
 * @returns {Array<{lang: string, key: string, line: number, subject: string}>}
 */
const parsePython = (lines) => {
    let line = 0;
    let found = null;
    lines.forEach((raw) => {
        const frame = /^\s*File "[^"]*", line (\d+)/.exec(raw);
        if (frame) {
            line = Number(frame[1]);
            return;
        }
        const m = /^([A-Z]\w*(?:Error|Exception))(?::\s?(.*))?$/.exec(raw.trim());
        if (!m) {
            return;
        }
        const type = m[1];
        const msg = m[2] || '';
        const entry = PYTHON.find((p) => p.type.test(type) && (!p.msg || p.msg.test(msg)));
        if (entry) {
            let subject = '';
            if (entry.key === 'name') {
                subject = (/name '([^']+)'/.exec(msg) || [])[1] || '';
            } else if (entry.key === 'attribute') {
                subject = (/attribute '([^']+)'/.exec(msg) || [])[1] || '';
            }
            found = {lang: 'py', key: entry.key, line, subject};
        }
    });
    return found ? [found] : [];
};

/**
 * Java: javac errors (File.java:5: error: ...) and the exception of a run with the first line of a .java file under it.
 *
 * @param {string[]} lines
 * @returns {Array<{lang: string, key: string, line: number, subject: string}>}
 */
const parseJava = (lines) => {
    const hints = [];
    lines.forEach((raw, i) => {
        const compile = /(?:^|[\s/\\])[^\s:/\\]+\.java:(\d+): error: (.*)$/.exec(raw);
        if (compile) {
            const entry = JAVA.find((p) => p.re.test(compile[2]));
            if (!entry) {
                return;
            }
            let subject = '';
            if (entry.key === 'symbol') {
                for (const next of lines.slice(i + 1, i + 5)) {
                    const sym = /^\s*symbol:\s+(?:variable|method|class)\s+([\w$]+)/.exec(next);
                    if (sym) {
                        subject = sym[1];
                        break;
                    }
                }
            }
            hints.push({lang: 'java', key: entry.key, line: Number(compile[1]), subject});
            return;
        }
        const thrown = /^(?:Exception in thread "[^"]*" |Caused by: )?((?:java|javax)\.[\w.$]+(?:Exception|Error))\b/
            .exec(raw.trim());
        if (thrown) {
            const entry = JAVA.find((p) => p.re.test(thrown[1]));
            if (!entry) {
                return;
            }
            // The first frame of the program, not of the JDK (java.base/java.lang.Integer.parseInt(Integer.java:662)).
            let line = 0;
            for (const next of lines.slice(i + 1)) {
                const at = /^\s*at (?![\w.]+\/|(?:java|javax|jdk|sun)\.).*\([^():]+\.java:(\d+)\)/.exec(next);
                if (at) {
                    line = Number(at[1]);
                    break;
                }
            }
            hints.push({lang: 'java', key: entry.key, line, subject: ''});
        }
    });
    return hints;
};

/**
 * C#: compiler errors (File.cs(5,13): error CS0103: ...) and the .NET exception of a run with its line, when shown.
 *
 * @param {string[]} lines
 * @returns {Array<{lang: string, key: string, line: number, subject: string}>}
 */
const parseCsharp = (lines) => {
    const hints = [];
    lines.forEach((raw, i) => {
        const compile = /\.cs\((\d+),\d+\): error (CS\d{4}): (.*)$/.exec(raw);
        if (compile) {
            const entry = CSHARP.find((p) => p.re.test(compile[2]));
            if (!entry) {
                return;
            }
            const subject = entry.key === 'name' ? ((/name [`'‘]([^`'’]+)['’]/.exec(compile[3]) || [])[1] || '') : '';
            hints.push({lang: 'cs', key: entry.key, line: Number(compile[1]), subject});
            return;
        }
        const thrown = /^(?:Unhandled [Ee]xception[.:]?\s*)?(?:\[ERROR\] FATAL UNHANDLED EXCEPTION: )?(System\.[\w.]+Exception)\b/
            .exec(raw.trim());
        const overflow = /^Stack overflow\b/.test(raw.trim());
        if (!thrown && !overflow) {
            return;
        }
        const entry = CSHARP.find((p) => p.re.test(thrown ? thrown[1] : raw.trim()));
        if (!entry) {
            return;
        }
        let line = 0;
        for (const next of lines.slice(i + 1)) {
            const at = /\.cs:line (\d+)/.exec(next);
            if (at) {
                line = Number(at[1]);
                break;
            }
        }
        hints.push({lang: 'cs', key: entry.key, line, subject: ''});
    });
    return hints;
};

const PARSERS = {py: parsePython, java: parseJava, cs: parseCsharp};

/**
 * Find known Python, Java or C# errors in the output of a compiler or a run.
 *
 * @param {string} output
 * @param {string} [lang] the language of the run (python, java, csharp); empty: find it from the output
 * @param {number} [maxHints]
 * @returns {Array<{lang: string, key: string, line: number, subject: string}>} lang is py, java or cs
 */
export const parseErrors = (output, lang = '', maxHints = MAX_HINTS) => {
    const text = String(output || '');
    if (!text) {
        return [];
    }
    let prefixes = Object.values(LANGUAGES);
    if (lang) {
        if (!LANGUAGES[lang]) {
            return [];
        }
        prefixes = [LANGUAGES[lang]];
    }
    const lines = text.split(/\r?\n/);
    for (const prefix of prefixes) {
        const hints = [];
        const seen = new Set();
        for (const hint of PARSERS[prefix](lines)) {
            const id = `${hint.key}:${hint.line}:${hint.subject}`;
            if (!seen.has(id)) {
                seen.add(id);
                hints.push(hint);
            }
        }
        if (hints.length) {
            return hints.slice(0, maxHints);
        }
    }
    return [];
};

/**
 * Whether an output has a Python, Java or C# error with an explanation.
 *
 * @param {string} output
 * @param {string} [lang]
 * @returns {boolean}
 */
export const hasErrorHint = (output, lang = '') => parseErrors(output, lang, 1).length > 0;

/**
 * The line of the first explained error, or 0.
 *
 * @param {string} output
 * @param {string} [lang]
 * @returns {number}
 */
export const errorLine = (output, lang = '') => {
    const hint = parseErrors(output, lang).find((h) => h.line > 0);
    return hint ? hint.line : 0;
};

const noteWatch = new WeakMap();

/**
 * Notes under the lines of the editor for the explanations of an error: clears the notes of the last run and gives
 * the onNote function for renderErrorHints. The notes go when the code is changed.
 *
 * @param {?Object} editor the code editor of tiny_codelab/monaco
 * @returns {?function(number, string): void} null when the editor cannot show notes
 */
export const errorNotes = (editor) => {
    if (!editor?.addLineNote) {
        return null;
    }
    editor.clearLineNotes();
    if (!noteWatch.has(editor)) {
        noteWatch.set(editor, true);
        editor.onChange(() => {
            if (noteWatch.get(editor)) {
                noteWatch.set(editor, false);
                editor.clearLineNotes();
            }
        });
    }
    noteWatch.set(editor, true);
    return (line, text) => editor.addLineNote(line, text, 'error');
};

/**
 * Build the explanation panel for Python, Java or C# errors, or null when no known error is in the output.
 *
 * @param {string} output
 * @param {Object} [options]
 * @param {string} [options.lang] the language of the run (python, java, csharp); empty: find it from the output
 * @param {number} [options.offset] lines of hidden code before the editor's code
 * @param {function(number): void} [options.onLine] called when the user clicks a line number
 * @param {boolean} [options.lines] show the line numbers (false when the hidden lines are not known)
 * @param {function(number, string): void} [options.onNote] called with the line of the editor and the plain text of each
 *     explanation that has a line, to show it under the line
 * @returns {Promise<?HTMLElement>}
 */
export const renderErrorHints = async(output, {lang = '', offset = 0, onLine = null, lines = true, onNote = null} = {}) => {
    const hints = parseErrors(output, lang);
    if (!hints.length) {
        return null;
    }
    const requests = [{key: 'errhint_title', component}, {key: 'cmphint_line', component},
        ...hints.map((h) => {
            const key = `err_${h.lang}_${h.key}`;
            return WITH_SUBJECT.has(`${h.lang}_${h.key}`) ? {key, component, param: h.subject || '?'} : {key, component};
        })];
    const values = await getStrings(requests);

    const box = document.createElement('aside');
    box.className = 'tiny_codelab-cmphints tiny_codelab-errhints alert alert-info py-2 px-3 mt-2 mb-1 small';
    const title = document.createElement('div');
    title.className = 'tiny_codelab-cmphints-title fw-bold mb-1';
    title.textContent = values[0];
    const list = document.createElement('ul');
    list.className = 'tiny_codelab-cmphints-list mb-0 ps-3';
    hints.forEach((hint, i) => {
        const item = document.createElement('li');
        const shown = hint.line > offset ? hint.line - offset : hint.line;
        if (lines && shown > 0) {
            item.append(lineBadge(shown, values[1], onLine));
        }
        appendFormatted(item, values[i + 2]);
        if (onNote && lines && shown > 0) {
            const plain = document.createElement('span');
            appendFormatted(plain, values[i + 2]);
            onNote(shown, plain.textContent);
        }
        list.append(item);
    });
    box.append(title, list);
    return box;
};
