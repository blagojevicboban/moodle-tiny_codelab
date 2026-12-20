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
 * Quick fixes (the light bulb of Monaco) for the commonest mistakes of beginners: a missing semicolon or closing bracket
 * in C, C++, Java and C#, a missing colon or closing bracket in Python. A fix only adds the one character the compiler
 * names, it never rewrites the program. It is offered only where the editor gives help (not in a test).
 *
 * The decision is a pure function so it has node tests; the registration is the only part that needs Monaco.
 *
 * @module     tiny_codelab/quickfix-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const LANGUAGES = ['python', 'c', 'cpp', 'java', 'csharp'];
const CLIKE = ['c', 'cpp', 'java', 'csharp'];
const EXPECTED = [
    /(?:^|[\s(])'?([;)\]}])'?\s+expected/i,
    /expected\s+'([;)\]}])'/i,
];
const PY_HEAD = /^\s*(?:if|elif|else|for|while|def|class|try|except|finally|with|match|case)\b/;

/**
 * Count the brackets of a line that are opened and not closed (strings and comments are not skipped: when the line holds
 * quotes the answer is "not sure").
 *
 * @param {string} text one line
 * @returns {?number} open brackets, or null when the line has quotes or a comment
 */
const openBrackets = (text) => {
    if (/["'#]/.test(text)) {
        return null;
    }
    let depth = 0;
    for (const ch of text) {
        if (ch === '(' || ch === '[') {
            depth++;
        } else if (ch === ')' || ch === ']') {
            depth--;
        }
    }
    return depth;
};

/**
 * The fix for a mistake in Python: the colon at the end of a line that starts a block.
 *
 * @param {function(number): string} lineAt text of a line (1-based), '' outside the program
 * @param {number} line line of the marker
 * @returns {?{line: number, column: number, text: string}}
 */
const pythonFix = (lineAt, line) => {
    for (const number of [line, line - 1]) {
        const text = lineAt(number);
        if (number < 1 || !PY_HEAD.test(text) || /:\s*(?:#.*)?$/.test(text) || openBrackets(text) !== 0) {
            continue;
        }
        if (/^\s*(?:else|try|finally)\s*$/.test(text) || /\S\s*$/.test(text.replace(/#.*$/, ''))) {
            return {line: number, column: text.replace(/\s+$/, '').length + 1, text: ':'};
        }
    }
    return null;
};

/**
 * The fix for a marker, or null when there is no safe one.
 *
 * @param {string} lang Monaco language id
 * @param {{message: string, line: number, column: number}} marker the compiler message and where it starts
 * @param {function(number): string} lineAt text of a line (1-based), '' outside the program
 * @returns {?{line: number, column: number, text: string}} insert text at line:column
 */
export const suggest = (lang, marker, lineAt) => {
    if (lang === 'python') {
        return pythonFix(lineAt, marker.line);
    }
    if (!CLIKE.includes(lang)) {
        return null;
    }
    for (const pattern of EXPECTED) {
        const found = pattern.exec(marker.message || '');
        if (found) {
            return {line: marker.line, column: marker.column, text: found[1]};
        }
    }
    return null;
};

const QUICKFIX_COMMAND = 'codelab.quickfix.applied';

/**
 * Register the quick fixes in a Monaco instance (once per frame).
 *
 * @param {Object} monaco
 * @param {function(string): string} title the text of the fix for the inserted character
 */
export const registerQuickFix = (monaco, title) => {
    if (monaco.codelabQuickFix || !monaco.languages.registerCodeActionProvider) {
        return;
    }
    monaco.codelabQuickFix = true;
    monaco.editor.registerCommand(QUICKFIX_COMMAND, () => monaco.codelabQuickFixHook?.());
    const provider = {
        provideCodeActions: (model, range, context) => {
            const actions = [];
            if (model.codelab?.help === false) {
                return {actions, dispose: () => null};
            }
            const lineAt = (n) => (n >= 1 && n <= model.getLineCount() ? model.getLineContent(n) : '');
            context.markers.forEach((marker) => {
                if (marker.severity !== monaco.MarkerSeverity.Error) {
                    return;
                }
                const fix = suggest(model.getLanguageId(), {
                    message: marker.message, line: marker.startLineNumber, column: marker.startColumn,
                }, lineAt);
                if (fix) {
                    actions.push({
                        title: title(fix.text),
                        kind: 'quickfix',
                        diagnostics: [marker],
                        isPreferred: true,
                        // Tells the editor that a fix was used (the review counts them: tiny_codelab/monaco onQuickFix).
                        command: {id: QUICKFIX_COMMAND, title: ''},
                        edit: {edits: [{
                            resource: model.uri,
                            versionId: model.getVersionId(),
                            textEdit: {
                                range: {startLineNumber: fix.line, startColumn: fix.column,
                                    endLineNumber: fix.line, endColumn: fix.column},
                                text: fix.text,
                            },
                        }]},
                    });
                }
            });
            return {actions, dispose: () => null};
        },
    };
    LANGUAGES.forEach((id) => monaco.languages.registerCodeActionProvider(id, provider));
};
