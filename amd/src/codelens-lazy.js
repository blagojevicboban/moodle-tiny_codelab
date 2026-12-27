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
 * CodeLens above the entry point of a program: the links "Run" and "Step" where the program starts (main in C, C++,
 * Java and C#, the `if __name__ == "__main__"` block in Python). The links call the same functions as the buttons of
 * the toolbar, which the page gives in the option `lens` of createEditor. The page can also give links of its own above
 * any line (`lens.links`), such as the tests of a function in qtype_codelab.
 *
 * Finding the entry point is a pure function, so it has a node test; the registration is the only part that needs Monaco.
 *
 * @module     tiny_codelab/codelens-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const ENTRY = {
    python: /^if\s+__name__\s*==\s*(?:"__main__"|'__main__')\s*:/,
    c: /^\s*(?:int|void)\s+main\s*\(/,
    cpp: /^\s*(?:int|void)\s+main\s*\(/,
    java: /\bpublic\s+static\s+void\s+main\s*\(/,
    csharp: /\bstatic\s+(?:async\s+)?(?:void|int|Task(?:<int>)?)\s+Main\s*\(/,
};

/**
 * A line without its comments (and, outside Python, its strings), so that code quoted in them is not taken for code.
 * Python keeps its strings: the entry point has one (`"__main__"`).
 *
 * @param {string} text one line
 * @param {string} lang Monaco language id
 * @returns {string}
 */
const bare = (text, lang) => (lang === 'python'
    ? text.replace(/#.*$/, '')
    : text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""').replace(/\/\/.*$/, ''));

/**
 * The line where the program starts.
 *
 * @param {string} lang Monaco language id
 * @param {string[]} lines the lines of the program
 * @returns {number} line number (1-based), or 0 when the language has no entry point or the program has none
 */
export const entryLine = (lang, lines) => {
    const pattern = ENTRY[lang];
    if (!pattern) {
        return 0;
    }
    const found = lines.findIndex((text) => pattern.test(bare(text, lang)));
    return found + 1;
};

const RUN_COMMAND = 'codelab.lens.run';
const STEP_COMMAND = 'codelab.lens.step';
const LINK_COMMAND = 'codelab.lens.link';

/** Languages with links: those with an entry point, and those whose functions qtype_codelab finds. */
const LANGUAGES = [...Object.keys(ENTRY), 'javascript', 'typescript'];

/**
 * The links of the page for a program: only those with a text, a function and a line of the program.
 *
 * @param {?{links: ?function(string[], string): Array<{line: number, title: string, run: function(): void}>}} lens
 * @param {string[]} lines the lines of the program
 * @param {string} lang Monaco language id
 * @returns {Array<{line: number, title: string, run: function(): void}>}
 */
export const pageLinks = (lens, lines, lang) => (typeof lens?.links === 'function' ? lens.links(lines, lang) : [])
    .filter((link) => link.title && typeof link.run === 'function' && link.line >= 1 && link.line <= lines.length);

/**
 * Register the CodeLens provider in a Monaco instance (once per frame). The links of a model come from
 * `model.codelab.lens` ({run, step, links}, each may be null).
 *
 * @param {Object} monaco
 * @param {{run: string, step: string}} titles the texts of the two links
 */
export const registerCodeLens = (monaco, titles) => {
    if (monaco.codelabLens || !monaco.languages.registerCodeLensProvider) {
        return;
    }
    monaco.codelabLens = true;
    const hook = (name) => (accessor, uri) => monaco.editor.getModel(monaco.Uri.parse(uri))?.codelab?.lens?.[name]?.();
    monaco.editor.registerCommand(RUN_COMMAND, hook('run'));
    monaco.editor.registerCommand(STEP_COMMAND, hook('step'));
    monaco.editor.registerCommand(LINK_COMMAND, (accessor, run) => run());
    const provider = {
        provideCodeLenses: (model) => {
            const lens = model.codelab?.lens;
            const lenses = [];
            const lines = lens ? model.getLinesContent() : [];
            const rangeOf = (line) => ({startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1});
            const line = entryLine(model.getLanguageId(), lines);
            if (line) {
                const range = rangeOf(line);
                const uri = model.uri.toString();
                [['run', RUN_COMMAND], ['step', STEP_COMMAND]].forEach(([name, id]) => {
                    if (lens[name]) {
                        lenses.push({range, command: {id, title: titles[name], arguments: [uri]}});
                    }
                });
            }
            pageLinks(lens, lines, model.getLanguageId()).forEach((link) => lenses.push({range: rangeOf(link.line),
                command: {id: LINK_COMMAND, title: link.title, arguments: [link.run]}}));
            return {lenses, dispose: () => null};
        },
    };
    LANGUAGES.forEach((id) => monaco.languages.registerCodeLensProvider(id, provider));
};
