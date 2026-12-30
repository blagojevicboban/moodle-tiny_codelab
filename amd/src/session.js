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
 * A run of a Python program in the browser tied to an editor, a console and a debugger panel: output and input in the
 * console; in Step mode, or at a breakpoint, the line that runs next marked in the editor, with the call stack, the
 * variables and a trace table (tiny_codelab/debugpanel); Step, Step over, Step out and Continue.
 *
 * @module     tiny_codelab/session
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';
import {component} from './common';
import {runPython} from './python';
import {errorNotes, renderErrorHints} from './errorhint';
import {Terminal} from './terminal-lazy';
import {DebugPanel} from './debugpanel-lazy';
import {TurtleView} from './turtle-lazy';
import {ChartView, imageFigure, imageSource} from './chart-lazy';
import {BINARY_TYPE, HEX_KEYS, hexView} from './hexview-lazy';

const KEYS = ['loadingpython', 'running_browser', 'paused', 'status_ok', 'status_runtime', 'status_stopped',
    'status_toolong', 'inputline', 'inputok', 'turtle', 'turtlelimit', 'filesafter', 'filelines', 'filecut',
    'loadingpackages', 'chart', 'chartsvg', 'chartpng', 'chartlimit', 'chartsize', 'imagetoolarge', ...HEX_KEYS];
let strings = null;

/**
 * Strings, loaded once.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    if (!strings) {
        const values = await getStrings(KEYS.map((key) => ({key, component})));
        strings = Object.fromEntries(KEYS.map((key, i) => [key, values[i]]));
    }
    return strings;
};

/**
 * Number of lines of a text, as a reader counts them (a new line at the end does not start another line).
 *
 * @param {string} text
 * @returns {number}
 */
export const lineCount = (text) => (text === '' ? 0 : text.replace(/\n$/, '').split('\n').length);

/**
 * The files a run made or changed, under the console: the images (PNG, SVG), then each name with its number of lines, its
 * text shown on a click (of an SVG image too; a PNG image has no text), or its bytes when it is binary.
 *
 * @param {Object<string, string>} s strings
 * @param {Array<{name: string, text: string, size: number, type?: string, data?: string}>} files
 * @returns {HTMLElement}
 */
export const filesAfterRun = (s, files) => {
    const box = document.createElement('div');
    box.className = 'tiny_codelab-files-after mt-2';
    const title = document.createElement('div');
    title.className = 'fw-bold';
    title.textContent = s.filesafter;
    box.append(title);
    const images = document.createElement('div');
    images.className = 'tiny_codelab-charts';
    for (const file of files) {
        const src = imageSource(file);
        if (src) {
            images.append(imageFigure(s, file.name, src));
        } else if (file.type && file.type !== BINARY_TYPE) {
            const note = document.createElement('p');
            note.className = 'tiny_codelab-chart-note';
            note.textContent = s.imagetoolarge.replace('{$a}', file.name);
            images.append(note);
        }
    }
    if (images.childElementCount) {
        box.append(images);
    }
    for (const file of files.filter((f) => f.type !== 'image/png')) {
        const binary = file.type === BINARY_TYPE;
        if (binary) {
            const bytes = document.createElement('details');
            const size = document.createElement('summary');
            size.textContent = s.hexsize.replace('{$a->name}', file.name).replace('{$a->size}', file.size);
            bytes.append(size, hexView(s, file));
            box.append(bytes);
        }
        if (binary && !file.text) {
            continue;
        }
        // A text, also the one in a .bin or .dat file.
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = s.filelines.replace('{$a->name}', file.name).replace('{$a->lines}', lineCount(file.text));
        const pre = document.createElement('pre');
        pre.className = 'mb-1';
        pre.textContent = file.text;
        details.append(summary, pre);
        if (!binary && file.size > file.text.length) {
            const cut = document.createElement('div');
            cut.className = 'small';
            cut.textContent = s.filecut.replace('{$a}', file.text.length);
            details.append(cut);
        }
        box.append(details);
    }
    return box;
};

/**
 * The lines of a call stack in the editor: a line of the hidden code becomes 0.
 *
 * @param {Array<{func: string, line: number, vars: Object|Array}>} stack frames of the whole program
 * @param {number} offset lines of hidden code before the editor's code
 * @param {number} lines lines of the editor
 * @returns {Array<{func: string, line: number, vars: Object<string, string>}>}
 */
export const editorStack = (stack, offset, lines) => stack.map((frame) => {
    const line = frame.file ? frame.line : frame.line - offset;
    const valid = frame.file ? line >= 1 : (line >= 1 && line <= lines);
    const vars = Array.isArray(frame.vars) ? Object.fromEntries(frame.vars.map((v) => [v.name, v.value])) : frame.vars;
    return {func: frame.func === '<module>' ? '' : frame.func, line: valid ? line : 0, vars,
        ...(frame.file ? {file: frame.file} : {}),
        ...(frame.refs ? {refs: frame.refs} : {}), ...(frame.objects ? {objects: frame.objects} : {}),
        ...(frame.addrs ? {addrs: frame.addrs} : {})};
});

export class PythonSession {
    /**
     * A session.
     *
     * @param {Object} options
     * @param {string} options.base address of the Pyodide files
     * @param {import('./monaco').CodeEditor} options.editor
     * @param {HTMLElement} options.panel console panel
     * @param {HTMLElement} options.vars debugger panel
     * @param {function(string): void} options.onState idle, running or paused
     * @param {function(): string} [options.program] the whole program (default: the code of the editor)
     * @param {number} [options.offset] lines of hidden code before the editor's code in the program; Step passes over
     *     the hidden lines and marks the editor's lines
     * @param {function(): Array<{name: string, text: string}>} [options.files] the files put in the working folder before
     *     each run (tiny_codelab 1.22)
     * @param {function(): string[]} [options.args] command line arguments (sys.argv[1:])
     * @param {boolean} [options.errorHints] explain the Python error of a run under the console (false without typing
     *     help, noassist)
     */
    constructor({base, editor, panel, vars, onState, program = null, offset = 0, files = null, args = null,
            errorHints = true}) {
        this.errorHints = errorHints;
        this.base = base;
        this.files = files || (() => []);
        this.args = args || (() => []);
        this.editor = editor;
        this.program = program || (() => editor.getValue());
        this.offset = offset;
        this.panel = panel;
        this.vars = vars;
        this.onState = onState;
        this.run = null;
        this.terminal = null;
        this.state = 'idle';
        this.mode = 'step';
        this.given = '';
        this.debug = new DebugPanel(vars, {step: () => this.step(), next: () => this.next(), out: () => this.out(),
            mark: (line) => this.editor.highlightLine(line), terminal: () => this.terminal,
            values: (vars) => this.editor.setValues?.(vars),
            onWatches: (exprs) => this.run?.setWatches(exprs),
            again: () => this.start(true, this.given), source: () => this.editor.getValue()});
        // Breakpoints set or removed while the program runs.
        this.editor.onBreakpointsChange?.((lines) => this.run?.setBreakpoints(
            lines.map((bp) => (typeof bp === 'number' ? bp + this.offset : {...bp, line: bp.line + this.offset}))
        ));
    }

    /**
     * Change the state and tell the owner.
     *
     * @param {string} state
     */
    setState(state) {
        this.state = state;
        this.onState(state);
    }

    /**
     * Start the program.
     *
     * @param {boolean} step stop before the first line
     * @param {string} stdin lines given to input() first; then the reader is asked
     */
    async start(step, stdin = '') {
        const s = await loadStrings();
        const queue = stdin === '' ? [] : stdin.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
        // The lines the program read, for Step again with the same input.
        let given = '';
        this.terminal = new Terminal(this.panel, s.inputline, s.inputok);
        // The console was emptied: a drawing of turtle graphics comes back with the first event of this run.
        let turtle = null;
        // So were the charts of the run before: their images are freed.
        this.charts?.dispose();
        this.charts = null;
        this.terminal.setStatus(s.running_browser, 'running');
        this.debug.reset();
        this.editor.highlightLine(null);
        this.mode = step ? 'step' : 'continue';
        this.setState('running');
        const terminal = this.terminal;
        // The error output of this run, for the explanation of a Python error at the end.
        let errors = '';
        const breakpoints = (this.editor.getBreakpoints?.() || [])
            .map((bp) => (typeof bp === 'number' ? bp + this.offset : {...bp, line: bp.line + this.offset}));
        this.run = runPython(this.base, this.program(), {
            onLoading: () => terminal.setStatus(s.loadingpython, 'running'),
            onStarted: () => terminal.setStatus(s.running_browser, 'running'),
            onOutput: (text, stream) => {
                if (stream === 'err' && errors.length < 16384) {
                    errors += text;
                }
                terminal.write(text, stream);
            },
            onFiles: (files) => {
                if (files.length) {
                    this.panel.append(filesAfterRun(s, files));
                }
            },
            onPackages: (names) => terminal.setStatus(s.loadingpackages.replace('{$a}', names.join(', ')), 'running'),
            onChart: (chart) => {
                if (!this.charts) {
                    this.charts = new ChartView(s);
                    this.panel.append(this.charts.root);
                }
                this.charts.add(chart);
            },
            onTurtle: (events) => {
                if (!turtle) {
                    turtle = new TurtleView(s);
                    this.panel.append(turtle.root);
                }
                turtle.add(events);
            },
            onInput: async() => {
                let line;
                if (queue.length) {
                    line = queue.shift();
                    terminal.write(line + '\n');
                } else {
                    line = await terminal.ask();
                }
                given += line + '\n';
                if (this.run) {
                    this.run.sendInput(line);
                }
            },
            onLine: (programLine, scope, vars, stack, heap, ret, watches) => {
                const lines = this.editor.getValue().split('\n').length;
                const line = programLine - this.offset;
                if (line < 1 || line > lines) {
                    // A line of the hidden code: go on as asked.
                    this.run.resume(this.mode === 'continue' ? 'continue' : 'step');
                    return;
                }
                terminal.setStatus(s.paused.replace('{$a}', line), 'running');
                this.editor.highlightLine(line);
                this.debug.show({line, stack: editorStack(stack, this.offset, lines), heap, ret, watches});
                this.setState('paused');
            },
            onWatches: (values) => this.debug.updateWatches(values),
            onDone: ({status, message}) => {
                terminal.cancelAsk();
                if (message && status === 'error') {
                    terminal.write(message + '\n', 'err');
                }
                const text = {ok: s.status_ok, stopped: s.status_stopped, toolong: s.status_toolong}[status] || s.status_runtime;
                terminal.setStatus(text, status === 'ok' ? 'ok' : 'error');
                this.editor.highlightLine(null);
                this.given = given;
                this.run = null;
                this.setState('idle');
                this.debug.finish();
                if (status === 'error' && this.errorHints) {
                    this.showErrorHints(errors);
                }
            },
        }, step, breakpoints, this.files(), this.debug.getWatches(), this.args());
    }

    /**
     * Explain the Python error of the run under the console, with a link to its line in the editor.
     *
     * @param {string} errors the error output of the run
     */
    async showErrorHints(errors) {
        const hints = await renderErrorHints(errors, {
            lang: 'python',
            offset: this.offset,
            onLine: (line) => this.editor.highlightLine(line),
            onNote: errorNotes(this.editor),
        });
        if (hints) {
            this.panel.append(hints);
        }
    }

    /**
     * Go on while paused.
     *
     * @param {string} mode step (one line, into calls), next (over calls), out (out of the function) or continue
     */
    go(mode) {
        if (this.run && this.state === 'paused') {
            this.mode = mode;
            this.setState('running');
            this.debug.running();
            if (mode === 'continue') {
                this.editor.highlightLine(null);
            }
            this.run.resume(mode);
        }
    }

    /**
     * Run the next line (paused).
     */
    step() {
        if (this.debug.inPast()) {
            this.debug.forward();
            return;
        }
        this.go('step');
    }

    /**
     * Run the next line without stopping in the functions it calls (paused).
     */
    next() {
        this.go('next');
    }

    /**
     * Run to the end of the current function (paused).
     */
    out() {
        this.go('out');
    }

    /**
     * Run on to the next breakpoint or the end (paused).
     */
    resume() {
        this.debug.stopAuto();
        this.go('continue');
    }

    /**
     * Stop the program.
     */
    stop() {
        this.debug.stopAuto();
        if (this.run) {
            this.run.stop();
        }
    }
}
