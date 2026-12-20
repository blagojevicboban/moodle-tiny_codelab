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
 * Inline completions ("ghost text"): the rest of a line that a beginner writes the same way every time, shown in grey and
 * accepted with Tab: the colon or the brace that ends the header of a block, the range of a counting loop, the
 * parameters of main. They are rules, not a model: nothing is sent anywhere and the suggestion never solves the
 * exercise, it only finishes the frame of a line. They are offered only where the editor gives help (not in a test)
 * and a student can turn them off in Editor settings.
 *
 * The decision is a pure function so it has node tests; the registration is the only part that needs Monaco.
 *
 * @module     tiny_codelab/ghost-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const LANGUAGES = ['python', 'c', 'cpp', 'java', 'csharp', 'javascript'];
const BRACED = ['c', 'cpp', 'java', 'csharp', 'javascript'];
const LOOP_TYPE = '(?:int|long|size_t|auto|let|var|const)\\s+';
const OPERATOR_END = /(?:\b(?:and|or|not|in|is|if|else|elif|lambda)|[-+*/%=<>!&|,.:([{])\s*$/;

/**
 * Whether the quotes and the brackets of a line are closed.
 *
 * @param {string} text one line
 * @returns {boolean}
 */
const closed = (text) => {
    const bare = text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    if (/["']/.test(bare)) {
        return false;
    }
    const count = (open, close) => bare.split(open).length - bare.split(close).length;
    return count('(', ')') === 0 && count('[', ']') === 0 && count('{', '}') === 0;
};

/**
 * The text to add after a prefix that does not end in a space: a space first.
 *
 * @param {string} before the line up to the cursor
 * @param {string} text what follows
 * @returns {string}
 */
const spaced = (before, text) => (/\s$/.test(before) ? text : ' ' + text);

/**
 * Suggestions of one line in Python.
 *
 * @param {string} before the line up to the cursor
 * @returns {?string}
 */
const python = (before) => {
    let found = /^\s*for\s+\w+\s+in\s*$/.exec(before);
    if (found) {
        return spaced(before, 'range(');
    }
    if (/^\s*for\s+\w+\s+in\s+range\($/.test(before)) {
        return 'n):';
    }
    if (/^\s*def\s+\w+\($/.test(before)) {
        return '):';
    }
    if (/^\s*if\s+__name__\s*$/.test(before)) {
        return spaced(before, '== "__main__":');
    }
    if (/^\s*if\s+__name__\s*==\s*$/.test(before)) {
        return spaced(before, '"__main__":');
    }
    if (/^\s*(?:else|try|finally)$/.test(before)) {
        return ':';
    }
    found = /^\s*(?:if|elif|while|for|def|class|with|except)\b.*[\w)\]"']$/.exec(before);
    if (found && closed(before) && !OPERATOR_END.test(before) && !/:\s*(?:#.*)?$/.test(before)) {
        return ':';
    }
    return null;
};

/**
 * Suggestions of one line in C, C++, Java, C# and JavaScript.
 *
 * @param {string} lang Monaco language id
 * @param {string} before the line up to the cursor
 * @returns {?string}
 */
const braced = (lang, before) => {
    if (lang === 'c' || lang === 'cpp') {
        if (/^\s*int\s+main\($/.test(before)) {
            return 'void) {';
        }
    }
    if (lang === 'java' && /\bpublic\s+static\s+void\s+main\($/.test(before)) {
        return 'String[] args) {';
    }
    if (lang === 'csharp' && /\bstatic\s+void\s+Main\($/.test(before)) {
        return 'string[] args) {';
    }
    let found = new RegExp(`^\\s*for\\s*\\(\\s*${LOOP_TYPE}(\\w+)\\s*=\\s*0;\\s*$`).exec(before);
    if (found) {
        return spaced(before, `${found[1]} < n; ${found[1]}++) {`);
    }
    found = new RegExp(`^\\s*for\\s*\\(\\s*${LOOP_TYPE}(\\w+)\\s*=\\s*0;\\s*\\1\\s*<\\s*\\w+;\\s*$`).exec(before);
    if (found) {
        return spaced(before, `${found[1]}++) {`);
    }
    if (/^\s*(?:\}\s*)?else$/.test(before)) {
        return ' {';
    }
    if (/^\s*(?:if|while|for|switch)\s*\(.*\)$/.test(before) && closed(before)) {
        return ' {';
    }
    return null;
};

/**
 * The rest of the line a beginner would write next, or null.
 *
 * @param {string} lang Monaco language id
 * @param {string} before the line up to the cursor
 * @param {string} after the line after the cursor
 * @returns {?string} text to insert at the cursor
 */
export const suggest = (lang, before, after) => {
    if (after.trim() !== '' || before.trim() === '' || !LANGUAGES.includes(lang)) {
        return null;
    }
    if (lang === 'python') {
        return python(before);
    }
    return BRACED.includes(lang) ? braced(lang, before) : null;
};

/**
 * Register the inline completions in a Monaco instance (once per frame).
 *
 * @param {Object} monaco
 * @param {function(): boolean} enabled whether the student wants them (Editor settings)
 */
export const registerGhost = (monaco, enabled) => {
    if (monaco.codelabGhost || !monaco.languages.registerInlineCompletionsProvider) {
        return;
    }
    monaco.codelabGhost = true;
    const provider = {
        provideInlineCompletions: (model, position) => {
            const items = [];
            if (enabled() && model.codelab?.help !== false && !model.codelab?.readOnly) {
                const line = model.getLineContent(position.lineNumber);
                const text = suggest(model.getLanguageId(), line.slice(0, position.column - 1), line.slice(position.column - 1));
                if (text) {
                    items.push({
                        insertText: text,
                        range: {startLineNumber: position.lineNumber, startColumn: position.column,
                            endLineNumber: position.lineNumber, endColumn: position.column},
                    });
                }
            }
            return {items};
        },
        freeInlineCompletions: () => null,
        disposeInlineCompletions: () => null,
    };
    LANGUAGES.forEach((id) => monaco.languages.registerInlineCompletionsProvider(id, provider));
};
