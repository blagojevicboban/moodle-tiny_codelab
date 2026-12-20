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
 * Folding of blocks in the editor. Python (and the other languages without brackets) fold by indentation, which Monaco
 * does itself. The languages with braces fold from the line of an opening brace to the line before the closing one
 * (so the closing brace stays visible), and a style with the brace alone on its line works as well.
 *
 * The brace matching skips strings, characters and comments; it is pure, so it has a node test.
 *
 * @module     tiny_codelab/folding-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const BRACE_LANGUAGES = ['javascript', 'typescript', 'c', 'cpp', 'java', 'csharp', 'css', 'json'];

/**
 * Moves the scanner over one character outside of braces: returns the new state of a string or a comment.
 *
 * @param {string} state '', a quote character, '//' or '/*'
 * @param {string} ch the character
 * @param {string} next the character after it
 * @returns {{state: string, skip: number}} the new state and how many following characters were used
 */
const scan = (state, ch, next) => {
    if (state === '/*') {
        return ch === '*' && next === '/' ? {state: '', skip: 1} : {state, skip: 0};
    }
    if (state === '//') {
        return {state, skip: 0};
    }
    if (state) {
        if (ch === '\\') {
            return {state, skip: 1};
        }
        return {state: ch === state ? '' : state, skip: 0};
    }
    if (ch === '/' && (next === '/' || next === '*')) {
        return {state: ch + next, skip: 1};
    }
    return {state: ch === '"' || ch === "'" || ch === '`' ? ch : '', skip: 0};
};

/**
 * The blocks of braces that span more than one line.
 *
 * @param {string} text the code
 * @returns {Array<{start: number, end: number}>} 1-based first line and last line to hide, in the order of the closing brace
 */
export const braceRanges = (text) => {
    const ranges = [];
    const stack = [];
    const source = String(text);
    const lines = source.split('\n');
    let line = 1;
    let state = '';
    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (ch === '\n') {
            line++;
            // A line comment and a string in quotes end with the line (a template literal may go on).
            state = state === '//' || state === '"' || state === "'" ? '' : state;
            continue;
        }
        const wasPlain = state === '';
        const step = scan(state, ch, source[i + 1]);
        state = step.state;
        i += step.skip;
        if (!wasPlain || state !== '') {
            continue;
        }
        if (ch === '{') {
            stack.push(line);
        } else if (ch === '}' && stack.length) {
            const open = stack.pop();
            if (line - 1 > open) {
                // A brace alone on its line (Allman style): the line of the header folds too.
                const first = lines[open - 1].trim() === '{' && open > 1 ? open - 1 : open;
                ranges.push({start: first, end: line - 1});
            }
        }
    }
    return ranges;
};

/**
 * Registers the folding of the languages with braces (once per Monaco).
 *
 * @param {Object} monaco
 */
export const registerFolding = (monaco) => {
    if (monaco.codelabFolding || !monaco.languages.registerFoldingRangeProvider) {
        return;
    }
    monaco.codelabFolding = true;
    const provider = {
        provideFoldingRanges: (model) => braceRanges(model.getValue()).map((r) => ({start: r.start, end: r.end})),
    };
    BRACE_LANGUAGES.forEach((id) => monaco.languages.registerFoldingRangeProvider(id, provider));
};
