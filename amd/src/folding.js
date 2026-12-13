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
 * @module     tiny_codelab/folding
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const BRACE_LANGUAGES = ['javascript', 'typescript', 'c', 'cpp', 'java', 'csharp', 'css', 'json'];

/**
 * The blocks of braces that span more than one line.
 *
 * @param {string} text the code
 * @returns {Array<{start: number, end: number}>} 1-based first line and last line to hide, in the order of the closing brace
 */
export const braceRanges = (text) => {
    const ranges = [];
    const stack = [];
    let line = 1;
    let quote = '';
    let comment = '';
    const source = String(text);
    const lines = source.split('\n');
    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        const next = source[i + 1];
        if (ch === '\n') {
            line++;
            if (comment === '//') {
                comment = '';
            }
            if (quote === '"' || quote === "'") {
                quote = '';
            }
            continue;
        }
        if (comment === '/*') {
            if (ch === '*' && next === '/') {
                comment = '';
                i++;
            }
        } else if (comment === '//') {
            continue;
        } else if (quote) {
            if (ch === '\\') {
                i++;
            } else if (ch === quote) {
                quote = '';
            }
        } else if (ch === '/' && (next === '/' || next === '*')) {
            comment = ch + next;
            i++;
        } else if (ch === '"' || ch === "'" || ch === '`') {
            quote = ch;
        } else if (ch === '{') {
            stack.push(line);
        } else if (ch === '}' && stack.length) {
            let start = stack.pop();
            // The lines after the opening brace up to the one before the closing brace.
            if (line - 1 > start) {
                // A brace alone on its line (Allman style): the line of the header folds too.
                if (lines[start - 1].trim() === '{' && start > 1) {
                    start--;
                }
                ranges.push({start, end: line - 1});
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
