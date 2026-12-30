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
 * A run on the interactive server (CodeLab runner) tied to a console: the program keeps running while the reader types
 * its input line by line, as in a terminal. Moodle gives a token for one session (tiny_codelab_session); the program
 * is sent over a WebSocket. Has the same state, start(), step(), resume() and stop() as tiny_codelab/session for Python:
 * C and C++ also run step by step (gdb on the server), C# (netcoredbg, runner 0.25+) and Java (runner 0.26+), with the
 * line that runs next marked and the variables shown.
 *
 * @module     tiny_codelab/remote
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Ajax from 'core/ajax';
import {getStrings} from 'core/str';
import {component, databaseLanguages} from './common';
import {stripLayoutComments} from './sqlddl-lazy';
import {Terminal} from './terminal-lazy';
import {DebugPanel} from './debugpanel-lazy';
import {editorStack, filesAfterRun} from './session';
import {HEX_KEYS, runnerFile} from './hexview-lazy';
import {parseSanitizer, formatSanitizer} from './sanitizer-lazy';
import {firstErrorLine, renderCompileHints} from './compilehint-lazy';
import {hasSqlError, renderSqlHints} from './sqlhint-lazy';
import {LANGUAGES as ERROR_LANGUAGES, errorLine, errorNotes, hasErrorHint, renderErrorHints, renderTimeHint,
    waitsTooLong} from './errorhint';

const KEYS = ['compiling', 'running', 'running_server', 'inputline', 'inputok', 'endinput', 'status_ok', 'status_runtime',
    'status_time', 'status_memory', 'status_toolong', 'status_stopped', 'status_compile', 'status_error', 'status_notconfigured',
    'status_nolanguage', 'status_ratelimit', 'status_busy', 'status_quota', 'status_suspended', 'status_expired',
    'status_disconnected', 'status_unreachable', 'paused', 'filesafter', 'filelines', 'filecut', 'chartpng',
    'chartsvg', 'imagetoolarge', ...HEX_KEYS,
    'san_index_oob', 'san_buffer_overflow', 'san_use_after_free', 'san_null_pointer', 'san_int_overflow', 'san_div_zero'];

/** Languages that run step by step on the interactive server. */
const STEP_LANGUAGES = ['c', 'cpp', 'csharp', 'java', 'javascript', 'typescript'];

/** Languages that read no input (SQL): the script runs to its end. */
const NO_INPUT = ['mysql'];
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
 * Whether a language runs on the interactive server of the site.
 *
 * @param {string[]|undefined} languages the interactive languages of runtime::config()
 * @param {string} lang
 * @returns {boolean}
 */
export const runsInteractively = (languages, lang) => Array.isArray(languages) && languages.includes(lang) &&
    typeof WebSocket !== 'undefined';

/**
 * Whether a language runs step by step on the interactive server of the site.
 *
 * @param {string[]|undefined} languages the interactive languages of runtime::config()
 * @param {string} lang
 * @returns {boolean}
 */
export const stepsInteractively = (languages, lang) => runsInteractively(languages, lang) && STEP_LANGUAGES.includes(lang);

/**
 * The field of the start message that gives a program its database (CodeLab runner 0.49).
 *
 * @param {string} lang
 * @param {string} setup SQL with the tables and data; a comment alone gives an empty database
 * @returns {{sqlSetup: (string|undefined)}}
 */
export const databaseFields = (lang, setup) => (databaseLanguages.includes(lang) && String(setup || '').trim() !== ''
    ? {sqlSetup: stripLayoutComments(setup)} : {});

export class RemoteSession {
    /**
     * A session.
     *
     * @param {Object} options
     * @param {string|function(): string} options.lang language, or a function giving the current one
     * @param {function(): string} options.program the whole program
     * @param {HTMLElement} options.panel console panel
     * @param {function(string): void} options.onState idle, running or paused
     * @param {number} [options.contextid] context of the page
     * @param {import('./monaco').CodeEditor} [options.editor] editor whose lines Step marks
     * @param {HTMLElement} [options.vars] variables panel of Step
     * @param {number} [options.offset] lines of hidden code before the editor's code; Step passes over hidden lines
     * @param {function(): string} [options.setup] SQL run before the program without showing its output; for C#, the SQL
     *     that prepares the database of the program (without it the program has none)
     * @param {function(): Array<{name: string, text: string}>} [options.files] input files in the working folder
     * @param {function(): string[]} [options.args] command line arguments of the program
     * @param {function(): string} [options.compiler] C/C++ compiler profile (gcc, msvc, clang)
     * @param {function(): string} [options.std] C/C++ language standard
     * @param {function(): boolean} [options.sanitize] safe mode (ASan/UBSan)
     * @param {boolean} [options.errorHints] explain Python, Java and C# errors (false without typing help, noassist)
     */
    constructor({lang, program, panel, onState, contextid = M.cfg.contextid, editor = null, vars = null, offset = 0,
            setup = () => '', files = null, args = null, compiler = null, std = null, sanitize = null, errorHints = true}) {
        this.errorHints = errorHints;
        this.setup = setup;
        this.files = files || (() => []);
        this.args = args || (() => []);
        this.compiler = compiler || (() => '');
        this.std = std || (() => '');
        this.sanitize = sanitize || (() => false);
        this.stderrText = '';
        this.editor = editor;
        this.vars = vars;
        this.offset = offset;
        this.mode = 'step';
        this.given = '';
        this.debug = vars ? new DebugPanel(vars, {step: () => this.step(), next: () => this.next(), out: () => this.out(),
            mark: (line, file) => this.editor?.highlightLine(line, file), terminal: () => this.terminal,
            values: (vars) => this.editor?.setValues?.(vars),
            onWatches: (expressions) => this.send({type: 'watches', expressions}),
            again: () => this.start(true, this.given), source: () => this.mainSource()}) : null;
        // Breakpoints set or removed while the program runs.
        const shiftBp = (bp) => {
            if (typeof bp === 'number') {
                return bp + this.offset;
            }
            return bp.file ? bp : {...bp, line: bp.line + this.offset};
        };
        this.shiftBp = shiftBp;
        editor?.onBreakpointsChange?.((lines) => this.send({
            type: 'breakpoints',
            lines: lines.map(shiftBp),
        }));
        this.lang = typeof lang === 'function' ? lang : () => lang;
        this.program = program;
        this.panel = panel;
        this.onState = onState;
        this.contextid = contextid;
        this.state = 'idle';
        this.ws = null;
        this.terminal = null;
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
     * Compile and run the program.
     *
     * @param {boolean} step stop before each line (C, C++, C# and Java)
     * @param {string} [stdin] input given before the start (sent at once; the rest is typed)
     */
    async start(step, stdin = '') {
        if (this.state !== 'idle') {
            return;
        }
        const s = this.strings = await loadStrings();
        this.debug?.reset();
        // The input of this run, for Step again with the same input.
        this.typed = stdin;
        this.mode = step ? 'step' : 'continue';
        const breakpoints = (this.editor?.getBreakpoints?.() || []).map(this.shiftBp);
        // Under gdb when stepping, or when Run has breakpoints to stop at.
        const debug = STEP_LANGUAGES.includes(this.lang()) && (step || breakpoints.length > 0);
        this.setState('running');
        this.terminal = new Terminal(this.panel, s.inputline, s.inputok);
        this.terminal.setStatus(s.compiling, 'running');
        let grant;
        try {
            const args = {contextid: this.contextid, lang: this.lang()};
            grant = await Ajax.call([{methodname: 'tiny_codelab_session', args}])[0];
        } catch (e) {
            const message = e?.message || e?.error || s.status_error;
            this.end(message, 'error');
            return;
        }
        if (grant.status !== 'ok') {
            this.end(s[`status_${grant.status}`] || s.status_error, 'error');
            return;
        }
        const ws = this.ws = new WebSocket(`${grant.url}?token=${encodeURIComponent(grant.token)}`);
        let finished = false;
        this.stderrText = '';
        ws.onopen = () => {
            const inputFiles = this.files();
            const argv = this.args();
            const cc = this.compiler();
            const std = this.std();
            const san = this.sanitize();
            const watches = this.debug?.getWatches?.() || [];
            const lang = this.lang();
            const code = lang === 'mysql' ? stripLayoutComments(this.program()) : this.program();
            const setupSql = lang === 'mysql' ? stripLayoutComments(this.setup()) : '';
            ws.send(JSON.stringify({type: 'start', lang, code, stdin,
                debug, step, breakpoints, setup: setupSql, binary: true,
                ...databaseFields(lang, this.setup()),
                ...(watches.length ? {watches} : {}),
                ...(inputFiles.length ? {files: inputFiles.map(runnerFile)} : {}),
                ...(argv.length ? {args: argv} : {}),
                ...(cc ? {compiler: cc} : {}),
                ...(std ? {std} : {}),
                ...(san ? {sanitize: true} : {})}));
        };
        ws.onmessage = (event) => {
            const message = JSON.parse(event.data);
            switch (message.type) {
                case 'compiling':
                    this.terminal.setStatus(s.compiling, 'running');
                    break;
                case 'compile':
                    finished = true;
                    this.showCompileError(message.output, s);
                    break;
                case 'running':
                    if (NO_INPUT.includes(this.lang())) {
                        this.terminal.setStatus(s.running, 'running');
                    } else {
                        this.terminal.setStatus(s.running_server, 'running');
                        this.typeLines(s.endinput);
                    }
                    break;
                case 'out':
                case 'err':
                    this.writeStream(message);
                    break;
                case 'paused':
                    this.paused(message);
                    break;
                case 'watches':
                    this.debug?.updateWatches(message.values);
                    break;
                case 'files':
                    if (Array.isArray(message.files) && message.files.length) {
                        this.panel.append(filesAfterRun(s, message.files));
                    }
                    break;
                case 'exit':
                    finished = true;
                    this.finishExit(message, s);
                    break;
                case 'error':
                    finished = true;
                    this.end(s[`status_${message.reason}`] || message.message, 'error');
                    break;
            }
        };
        ws.onclose = (event) => {
            if (!finished && this.state === 'running') {
                this.end(event.code === 1006 && !event.wasClean ? s.status_disconnected : s.status_stopped, 'error');
            }
        };
        ws.onerror = () => {
            if (!finished && this.state === 'running') {
                finished = true;
                // The server refused the connection (origin, secret) or cannot be reached.
                this.end(s.status_unreachable, 'error');
            }
        };
    }

    /**
     * Send the lines the reader types until the program ends or the input is closed.
     *
     * @param {string} eofLabel
     */
    async typeLines(eofLabel) {
        // Also while paused in Step mode: a line typed then is read when the program gets to its input.
        while (this.state !== 'idle' && this.ws?.readyState === WebSocket.OPEN) {
            const line = await this.terminal.ask(eofLabel);
            if (this.state === 'idle' || this.ws?.readyState !== WebSocket.OPEN) {
                return;
            }
            if (line === null) {
                this.ws.send(JSON.stringify({type: 'eof'}));
                return;
            }
            this.typed += `${line}\n`;
            this.ws.send(JSON.stringify({type: 'stdin', data: `${line}\n`}));
        }
    }

    /**
     * Text of the main program, also while a companion file tab is shown.
     *
     * @returns {string}
     */
    mainSource() {
        return this.editor?.getMainValue?.() ?? this.editor?.getValue() ?? '';
    }

    /**
     * The program stopped before a line (Step): mark it and show the variables; lines of the hidden code are passed.
     *
     * @param {Object} message of the server
     * @param {number} message.line line of the whole program that runs next
     * @param {?string} [message.file] companion file name (null/undefined for main program)
     * @param {string} message.func function of that line
     * @param {Array<{name: string, value: string}>} message.vars variables of the function
     * @param {Array<{func: string, line: number, vars: Array}>} [message.stack] the program's frames, innermost first
     * @param {Object<string, string>} [message.targets] what the pointers point to, by address (memory view)
     * @param {{refs: Array<Object<string, Object>>, heap: Object<string, Object>}} [message.objects] Java and C# (runner
     *     0.43): the objects of the program and the variables of each frame of the stack that refer to them
     * @param {Array<{expr: string, value: ?string}>} [message.watches] watched expressions evaluated at this stop
     */
    paused({line, file = null, func, vars, stack, targets, objects, watches}) {
        const s = this.strings;
        const shown = file ? line : line - this.offset;
        const lines = this.editor ? this.mainSource().split('\n').length : 0;
        const known = file ? this.editor?.hasFile?.(file) === true : (shown >= 1 && shown <= lines);
        if (!this.editor || !known) {
            // A line of the hidden code or of a file without a tab: go on as asked.
            this.send({type: this.mode === 'continue' ? 'continue' : 'step'});
            return;
        }
        this.terminal.setStatus(s.paused.replace('{$a}', file ? `${file}:${shown}` : shown), 'running');
        this.editor.highlightLine(shown, file);
        const frames = (stack || [{func, line, file, vars}])
            .map((frame, i) => (objects?.refs?.[i] ? {...frame, objects: objects.refs[i]} : frame));
        this.debug?.show({line: shown, file, stack: editorStack(frames, this.offset, lines), heap: objects?.heap || null,
            targets: targets || null, watches: watches || null});
        this.setState('paused');
    }

    /**
     * Send a message to the server, if the session is open.
     *
     * @param {Object} message
     */
    send(message) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        }
    }

    /**
     * Go on while paused.
     *
     * @param {string} mode step (one line, into calls), next (over calls), out (out of the function) or continue
     */
    go(mode) {
        if (this.state === 'paused') {
            this.mode = mode;
            this.setState('running');
            this.debug?.running();
            if (mode === 'continue') {
                this.editor?.highlightLine(null);
            }
            this.send({type: mode});
        }
    }

    /**
     * Run the next line (paused).
     */
    step() {
        if (this.debug?.inPast()) {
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
        this.debug?.stopAuto();
        this.go('continue');
    }

    /**
     * Stop the program.
     */
    stop() {
        this.debug?.stopAuto();
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({type: 'stop'}));
        } else if (this.state === 'running') {
            this.ws?.close();
        }
    }

    /**
     * Write an stdout or stderr chunk to the terminal and keep the input line at the bottom.
     *
     * @param {{type: string, data: string}} message
     */
    writeStream(message) {
        if (message.type === 'err' && this.stderrText.length < 16384) {
            this.stderrText += message.data;
        }
        this.terminal.write(message.data, message.type);
        if (this.terminal.field) {
            this.terminal.output.append(this.terminal.field);
            if (this.terminal.eofButton) {
                this.terminal.output.append(this.terminal.eofButton);
            }
        }
    }

    /**
     * Handle a compilation failure: print output, highlight the first error line, and append beginner hints.
     *
     * @param {string} output raw compiler output
     * @param {Object<string, string>} s strings
     */
    async showCompileError(output, s) {
        this.terminal.write(output, 'err');
        this.end(s.status_compile, 'error');
        if (ERROR_LANGUAGES[this.lang()]) {
            await this.showErrorHints(output, true);
            return;
        }
        const line = firstErrorLine(output);
        const shown = line > this.offset ? line - this.offset : line;
        if (shown > 0) {
            this.editor?.highlightLine(shown);
        }
        const hints = await renderCompileHints(output, {
            offset: this.offset,
            onLine: this.editor ? (l) => this.editor.highlightLine(l) : null,
        });
        if (hints && this.panel) {
            this.panel.append(hints);
        }
    }

    /**
     * Handle program exit, showing a sanitizer summary when safe mode caught an error.
     *
     * @param {{status: string, leaks?: Array<{addr: string, size: number}>}} message
     * @param {Object<string, string>} s
     */
    finishExit(message, s) {
        this.end(s[`status_${message.status}`] || s.status_runtime, message.status === 'ok' ? 'ok' : 'error',
            Array.isArray(message.leaks) ? message.leaks : []);
        if (message.status !== 'ok' && this.sanitize()) {
            this.showSanitizer(s);
        }
        if (this.lang() === 'mysql') {
            this.showSqlHints();
        }
        if (message.status !== 'ok' && ERROR_LANGUAGES[this.lang()]) {
            this.showErrorHints(this.stderrText, false);
        }
        if (this.errorHints && waitsTooLong(message.status, this.lang())) {
            this.showTimeHint();
        }
    }

    /**
     * Node.js: explain under the console why a program may run too long.
     */
    async showTimeHint() {
        const note = await renderTimeHint();
        this.panel?.append(note);
    }

    /**
     * Python, Java and C#: explain the error of the compiler or of the run under the console, with links to its line.
     *
     * @param {string} output compiler output or the stderr of the run
     * @param {boolean} mark highlight the line of the first error in the editor (compiler errors, like C and C++)
     */
    async showErrorHints(output, mark) {
        const lang = this.lang();
        if (!this.errorHints || !hasErrorHint(output, lang)) {
            return;
        }
        if (mark) {
            const line = errorLine(output, lang);
            const shown = line > this.offset ? line - this.offset : line;
            if (shown > 0) {
                this.editor?.highlightLine(shown);
            }
        }
        const hints = await renderErrorHints(output, {
            lang,
            offset: this.offset,
            onLine: this.editor ? (l) => this.editor.highlightLine(l) : null,
            // The explanation also stands under its line in the code, until the code is changed.
            onNote: errorNotes(this.editor),
        });
        if (hints && this.panel) {
            this.panel.append(hints);
        }
    }

    /**
     * SQL: explain the MariaDB errors of the run under the console, with links to their lines.
     */
    async showSqlHints() {
        const text = this.terminal?.output?.textContent || '';
        if (!hasSqlError(text)) {
            return;
        }
        const hints = await renderSqlHints(text, {
            offset: this.offset,
            onLine: this.editor ? (l) => this.editor.highlightLine(l) : null,
        });
        if (hints && this.panel) {
            this.panel.append(hints);
        }
    }

    /**
     * Show a translated ASan/UBSan summary banner and highlight the offending line in the editor.
     *
     * @param {Object<string, string>} s strings
     */
    showSanitizer(s) {
        const info = parseSanitizer(this.stderrText);
        if (!info) {
            return;
        }
        const shown = info.line > this.offset ? info.line - this.offset : info.line;
        const msg = formatSanitizer({...info, line: shown}, s);
        if (msg && this.panel) {
            const note = document.createElement('div');
            note.className = 'alert alert-warning py-1 px-2 mt-2 mb-1 small';
            note.textContent = msg;
            this.panel.prepend(note);
        }
        if (shown > 0) {
            this.editor?.highlightLine(shown);
        }
    }

    /**
     * The run ended: status line, no more input.
     *
     * @param {string} text
     * @param {string} kind ok or error
     * @param {Array<{addr: string, size: number}>} [leaks] unfreed heap blocks at exit (C/C++ Step)
     */
    end(text, kind, leaks = []) {
        this.debug?.stopAuto();
        this.given = this.typed || '';
        this.editor?.highlightLine(null);
        this.terminal?.cancelAsk();
        this.terminal?.setStatus(text, kind);
        if (this.ws && this.ws.readyState <= WebSocket.OPEN) {
            this.ws.close();
        }
        this.ws = null;
        if (this.state !== 'idle') {
            this.setState('idle');
        }
        this.debug?.finish(leaks);
    }
}
