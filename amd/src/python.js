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
 * Python in the browser: Pyodide in a Web Worker. input() waits for the reader (JavaScript Promise Integration, JSPI),
 * Step stops before every line of the program and sends its variables, Stop ends the worker (also an endless loop).
 *
 * One worker serves the whole page; a new run stops the one before.
 *
 * @module     tiny_codelab/python
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {TURTLE_PY} from './turtle-lazy';
import {MAX_FILE_SIZE} from './common';
import {BINARY_TYPE, MAX_BINARY_SIZE} from './hexview-lazy';
import {MAX_CHARTS, MAX_CHART_SIZE, neededPackages} from './chart-lazy';

/** Most characters of output passed on; then the program is stopped (an endless print would freeze the page). */
const MAX_OUTPUT = 200000;

// The Python side: input() through JSPI, a tracer for Step, errors shown with the lines of the program only.
const HARNESS = [
    'import sys, builtins, json, traceback, types',
    'import js',
    'from pyodide.ffi import run_sync',
    '',
    'def __codelab_tflush():',
    '    m = sys.modules.get("turtle")',
    '    if m is not None and hasattr(m, "_flush"):',
    '        m._flush()',
    '',
    'def __codelab_turtle_install():',
    '    m = types.ModuleType("turtle")',
    '    exec(compile(__codelab_turtle_src, "<turtle>", "exec"), m.__dict__)',
    '    sys.modules["turtle"] = m',
    '',
    '# Charts of matplotlib (tiny_codelab/chart): plt.show() sends each open figure as SVG and closes it.',
    'def __codelab_mpl_flush():',
    '    plt = sys.modules.get("matplotlib.pyplot")',
    '    if plt is None:',
    '        return',
    '    import io',
    '    for num in list(plt.get_fignums()):',
    '        fig = plt.figure(num)',
    '        title = ""',
    '        try:',
    '            if getattr(fig, "_suptitle", None) is not None:',
    '                title = fig._suptitle.get_text()',
    '            for ax in fig.get_axes():',
    '                if not title and ax.get_title():',
    '                    title = ax.get_title()',
    '        except Exception:',
    '            title = ""',
    '        buf = io.StringIO()',
    '        try:',
    '            fig.savefig(buf, format="svg", bbox_inches="tight")',
    '            js.codelab.chart(buf.getvalue(), title)',
    '        finally:',
    '            plt.close(fig)',
    '',
    'def __codelab_mpl_install():',
    '    import os',
    '    os.environ["MPLBACKEND"] = "agg"',
    '    try:',
    '        import matplotlib',
    '        matplotlib.use("agg")',
    '        import matplotlib.pyplot as plt',
    '    except Exception:',
    '        return',
    '    plt.close("all")',
    '    plt.show = lambda *args, **kwargs: __codelab_mpl_flush()',
    '',
    'def __codelab_input(prompt=""):',
    '    __codelab_tflush()',
    '    if prompt:',
    '        sys.stdout.write(str(prompt))',
    '        sys.stdout.flush()',
    '    return run_sync(js.codelab.readLine())',
    '',
    'def __codelab_vars(frame):',
    '    out = {}',
    '    skip = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type)',
    '    for k, v in frame.f_locals.items():',
    '        if k.startswith("__") or isinstance(v, skip):',
    '            continue',
    '        try:',
    '            r = repr(v)',
    '        except Exception:',
    '            r = "?"',
    '        out[k] = r if len(r) <= 200 else r[:197] + "..."',
    '    return json.dumps(out)',
    '',
    '__codelab_skip = (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type)',
    '__codelab_prim = (bool, int, float, complex, str, bytes, type(None))',
    '',
    'def __codelab_short(v):',
    '    try:',
    '        r = repr(v)',
    '    except Exception:',
    '        r = "?"',
    '    return r if len(r) <= 60 else r[:57] + "..."',
    '',
    '# The memory view (tiny_codelab/memview): a value is {"v": text} or {"r": id} of an object of the heap.',
    'def __codelab_ref(v, heap, depth):',
    '    if isinstance(v, __codelab_prim):',
    '        return {"v": __codelab_short(v)}',
    '    i = str(id(v))',
    '    if i in heap:',
    '        return {"r": i}',
    '    if len(heap) >= 60 or depth > 8 or isinstance(v, __codelab_skip):',
    '        return {"v": __codelab_short(v)}',
    '    node = {"t": type(v).__name__}',
    '    heap[i] = node',
    '    try:',
    '        if isinstance(v, (list, tuple, set, frozenset)):',
    '            many = isinstance(v, (set, frozenset))',
    '            seq = sorted(v, key=repr) if many else list(v)',
    '            node["k"] = "set" if many else ("tuple" if isinstance(v, tuple) else "list")',
    '            node["n"] = len(seq)',
    '            node["items"] = [__codelab_ref(x, heap, depth + 1) for x in seq[:50]]',
    '        elif isinstance(v, dict):',
    '            node["k"] = "dict"',
    '            node["n"] = len(v)',
    '            node["items"] = [[__codelab_ref(a, heap, depth + 1), __codelab_ref(b, heap, depth + 1)]',
    '                             for a, b in list(v.items())[:50]]',
    '        elif hasattr(v, "__dict__") and not callable(v):',
    '            fields = [(a, b) for a, b in vars(v).items() if not a.startswith("__")]',
    '            node["k"] = "object"',
    '            node["n"] = len(fields)',
    '            node["items"] = [[{"v": a}, __codelab_ref(b, heap, depth + 1)] for a, b in fields[:50]]',
    '        else:',
    '            node["k"] = "other"',
    '            node["items"] = [{"v": __codelab_short(v)}]',
    '    except Exception:',
    '        node["k"] = "other"',
    '        node["items"] = [{"v": "?"}]',
    '    return {"r": i}',
    '',
    'def __codelab_refs(frame, heap):',
    '    out = {}',
    '    for k, v in frame.f_locals.items():',
    '        if k.startswith("__") or isinstance(v, __codelab_skip):',
    '            continue',
    '        out[k] = __codelab_ref(v, heap, 0)',
    '    return out',
    '',
    'def __codelab_depth(frame):',
    '    depth = 0',
    '    while frame is not None:',
    '        if frame.f_code.co_filename == "<program>":',
    '            depth += 1',
    '        frame = frame.f_back',
    '    return depth',
    '',
    'def __codelab_stack(frame, ret=None):',
    '    stack = []',
    '    heap = {}',
    '    while frame is not None and len(stack) < 30:',
    '        if frame.f_code.co_filename == "<program>":',
    '            stack.append({"func": frame.f_code.co_name, "line": frame.f_lineno,',
    '                          "vars": json.loads(__codelab_vars(frame)), "refs": __codelab_refs(frame, heap)})',
    '        frame = frame.f_back',
    '    out = {"frames": stack, "heap": heap}',
    '    if ret is not None:',
    '        out["ret"] = ret',
    '    return json.dumps(out)',
    '',
    'def __codelab_watches(frame):',
    '    exprs = list(js.codelab.getWatches())',
    '    if not exprs:',
    '        return None',
    '    out = []',
    '    for expr in exprs:',
    '        try:',
    '            val = __codelab_short(eval(expr, frame.f_globals, frame.f_locals))',
    '        except Exception:',
    '            val = None',
    '        out.append({"expr": expr, "value": val})',
    '    return json.dumps(out)',
    '',
    'def __codelab_trace(frame, event, arg):',
    '    if frame.f_code.co_filename != "<program>":',
    '        return None',
    '    if event == "line":',
    '        c = js.codelab',
    '        mode = c.mode',
    '        cond = c.breakpointCondition(frame.f_lineno)',
    '        stop = False',
    '        if cond is not None:',
    '            if cond == "":',
    '                stop = c.breakpointPass(frame.f_lineno)',
    '            else:',
    '                try:',
    '                    stop = bool(eval(cond, frame.f_globals, frame.f_locals)) and c.breakpointPass(frame.f_lineno)',
    '                except Exception:',
    '                    stop = False',
    '        depth = 0',
    '        if not stop and mode != "continue":',
    '            depth = __codelab_depth(frame)',
    '            stop = mode == "step" or (mode == "next" and depth <= c.refDepth) or (mode == "out" and depth < c.refDepth)',
    '        if stop:',
    '            depth = depth or __codelab_depth(frame)',
    '            __codelab_tflush()',
    '            act = run_sync(c.step(frame.f_lineno, frame.f_code.co_name, __codelab_vars(frame),',
    '                                  __codelab_stack(frame), depth, __codelab_watches(frame)))',
    '            while act == "watches":',
    '                act = run_sync(c.updateWatches(__codelab_watches(frame)))',
    '    elif event == "return":',
    '        # The caller goes on in the middle of its line, without a line event: stop there when the function that',
    '        # returns is the one of the last stop (Step, Step over or Step out).',
    '        c = js.codelab',
    '        caller = frame.f_back',
    '        if c.mode != "continue" and caller is not None and caller.f_code.co_filename == "<program>":',
    '            depth = __codelab_depth(frame)',
    '            if depth == c.refDepth or (c.mode != "out" and depth < c.refDepth):',
    '                __codelab_tflush()',
    '                act = run_sync(c.step(caller.f_lineno, caller.f_code.co_name, __codelab_vars(caller),',
    '                                      __codelab_stack(caller, __codelab_short(arg)), depth - 1, __codelab_watches(caller)))',
    '                while act == "watches":',
    '                    act = run_sync(c.updateWatches(__codelab_watches(caller)))',
    '    return __codelab_trace',
    '',
    '# A run imports the files of the block as they are now: the modules of the run before are forgotten.',
    'def __codelab_forget():',
    '    import os, importlib',
    '    sys.dont_write_bytecode = True',
    '    for name, m in list(sys.modules.items()):',
    '        try:',
    '            # A folder without __init__.py is a package without a file.',
    '            path = getattr(m, "__file__", None) or next(iter(getattr(m, "__path__", [])), None)',
    '            if name != "__main__" and path and os.path.abspath(path).startswith(os.getcwd() + os.sep):',
    '                del sys.modules[name]',
    '        except Exception:',
    '            pass',
    '    importlib.invalidate_caches()',
    '',
    'def __codelab_run(code, trace):',
    '    __codelab_forget()',
    '    sys.argv = [str(a) for a in __codelab_argv]',
    '    builtins.input = __codelab_input',
    '    sys.modules.pop("turtle", None)',
    '    if "turtle" in code:',
    '        __codelab_turtle_install()',
    '    if "matplotlib" in code:',
    '        __codelab_mpl_install()',
    '    try:',
    '        compiled = compile(code, "<program>", "exec")',
    '    except SyntaxError as e:',
    '        sys.stderr.write("".join(traceback.format_exception_only(type(e), e)))',
    '        return "error"',
    '    if trace:',
    '        sys.settrace(__codelab_trace)',
    '    try:',
    '        exec(compiled, {"__name__": "__main__", "__builtins__": builtins})',
    '        return "ok"',
    '    except SystemExit:',
    '        return "ok"',
    '    except BaseException as e:',
    '        tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "<program>"]',
    '        sys.stderr.write("Traceback (most recent call last):\\n" + "".join(traceback.format_list(tb))',
    '                         + "".join(traceback.format_exception_only(type(e), e)))',
    '        return "error"',
    '    finally:',
    '        sys.settrace(None)',
    '        try:',
    '            __codelab_tflush()',
    '        except Exception:',
    '            pass',
    '        # A figure without plt.show() is shown at the end too.',
    '        try:',
    '            __codelab_mpl_flush()',
    '        except Exception:',
    '            pass',
    '        sys.stdout.flush()',
    '        sys.stderr.flush()',
    '',
    '# Complexity (tiny_codelab/complexity): the lines of the program run for one input, without its output.',
    'class __CodelabTooMany(Exception):',
    '    pass',
    '',
    'class __CodelabNull:',
    '    def write(self, s):',
    '        return len(s)',
    '    def flush(self):',
    '        pass',
    '',
    'def __codelab_count(code, stdin, limit):',
    '    __codelab_forget()',
    '    lines = stdin.split("\\n")',
    '    lines.reverse()',
    '    def given(prompt=""):',
    '        if not lines:',
    '            raise EOFError("EOF when reading a line")',
    '        return lines.pop()',
    '    count = [0]',
    '    def tracer(frame, event, arg):',
    '        if frame.f_code.co_filename != "<program>":',
    '            return None',
    '        if event == "line":',
    '            count[0] += 1',
    '            if count[0] > limit:',
    '                raise __CodelabTooMany()',
    '        return tracer',
    '    builtins.input = given',
    '    out, err = sys.stdout, sys.stderr',
    '    sys.stdout, sys.stderr = __CodelabNull(), __CodelabNull()',
    '    status = "ok"',
    '    try:',
    '        compiled = compile(code, "<program>", "exec")',
    '        sys.settrace(tracer)',
    '        exec(compiled, {"__name__": "__main__", "__builtins__": builtins})',
    '    except SystemExit:',
    '        pass',
    '    except __CodelabTooMany:',
    '        status = "toolong"',
    '    except BaseException as e:',
    '        status = "error"',
    '        count.append(type(e).__name__ + ": " + str(e)[:200])',
    '    finally:',
    '        sys.settrace(None)',
    '        sys.stdout, sys.stderr = out, err',
    '    return json.dumps({"status": status, "steps": count[0], "message": count[1] if len(count) > 1 else ""})',
].join('\n');

/**
 * Source of the worker (an ES module, as Pyodide is one).
 *
 * @param {string} base address of the Pyodide files, ending with /
 * @returns {string}
 */
const workerSource = (base) => `
import {loadPyodide} from ${JSON.stringify(base + 'pyodide.mjs')};
const HARNESS = ${JSON.stringify(HARNESS)};
const TURTLE = ${JSON.stringify(TURTLE_PY)};
let pyodide = null;
let pendingLine = null;
let pendingStep = null;
let written = 0;
let given = null;
// Charts of this run (tiny_codelab/chart): at most ${MAX_CHARTS}, each at most ${MAX_CHART_SIZE} characters.
let charts = 0;
let chartsNoted = false;
const decoder = new TextDecoder();
// After a run: the files it made or changed, also after an error (a program may write a file and then fail).
const postFiles = () => {
    if (!pyodide || !given) {
        return;
    }
    try {
        postMessage({type: 'files', files: changedFiles(given)});
    } catch (err) {
        postMessage({type: 'files', files: []});
    }
    given = null;
};
// Step by step: mode step (every line), next (not deeper than refDepth), out (above refDepth), continue (only at
// breakpoints).
let breakpoints = new Map();
let watches = [];
// Line -> {condition, hits, count}: stops from the pass hits on. A breakpoint that did not change keeps its count.
const setBreakpointMap = (list, restart = false) => {
    const before = restart ? new Map() : breakpoints;
    breakpoints = new Map();
    for (const item of (list || [])) {
        if (typeof item === 'number' && Number.isInteger(item) && item > 0) {
            breakpoints.set(item, {condition: '', hits: 1, count: 0});
        } else if (item && typeof item === 'object' && Number.isInteger(item.line) && item.line > 0) {
            const condition = typeof item.condition === 'string' ? item.condition.trim() : '';
            const hits = Number.isInteger(item.hits) && item.hits > 1 ? item.hits : 1;
            const old = before.get(item.line);
            const same = old && old.condition === condition && old.hits === hits;
            breakpoints.set(item.line, {condition, hits, count: same ? old.count : 0});
        }
    }
};
const setWatchList = (list) => {
    watches = (Array.isArray(list) ? list : [])
        .filter((e) => typeof e === 'string')
        .map((e) => e.trim().slice(0, 200))
        .filter((e) => e.length > 0)
        .slice(0, 20);
};
self.codelab = {
    turtle: (events) => postMessage({type: 'turtle', events}),
    chart: (svg, title) => {
        if (charts >= ${MAX_CHARTS}) {
            if (!chartsNoted) {
                chartsNoted = true;
                postMessage({type: 'chart', limit: 'count'});
            }
        } else if (svg.length > ${MAX_CHART_SIZE}) {
            postMessage({type: 'chart', limit: 'size'});
        } else {
            charts++;
            postMessage({type: 'chart', svg, title});
        }
    },
    mode: 'continue',
    refDepth: 0,
    isBreakpoint: (line) => breakpoints.has(line),
    breakpointCondition: (line) => (breakpoints.has(line) ? breakpoints.get(line).condition : null),
    breakpointPass: (line) => {
        const bp = breakpoints.get(line);
        return ++bp.count >= bp.hits;
    },
    getWatches: () => watches,
    readLine: () => new Promise((resolve) => {
        pendingLine = resolve;
        postMessage({type: 'input'});
    }),
    step: (line, scope, vars, stack, depth, watchValues) => new Promise((resolve) => {
        self.codelab.refDepth = depth;
        pendingStep = resolve;
        postMessage({type: 'line', line, scope, vars, stack, watches: watchValues || null});
    }),
    updateWatches: (watchValues) => new Promise((resolve) => {
        pendingStep = resolve;
        postMessage({type: 'watches', watches: watchValues || '[]'});
    }),
};
const writer = (stream) => ({
    write: (buffer) => {
        const text = decoder.decode(buffer);
        written += text.length;
        if (written > ${MAX_OUTPUT}) {
            postMessage({type: 'toolong'});
            throw new Error('Too much output');
        }
        postMessage({type: 'out', stream, text});
        return buffer.length;
    },
});
// Files of the block in the working folder: emptied first, so a run does not see the files of the run before.
let folders = [];
const putFiles = (files) => {
    const FS = pyodide.FS;
    const cwd = FS.cwd();
    // The folders of the run before, the inner ones first; one with a folder of the program inside stays.
    for (const folder of folders.reverse()) {
        try {
            for (const name of FS.readdir(folder)) {
                if (name !== '.' && name !== '..' && FS.isFile(FS.stat(folder + '/' + name).mode)) {
                    FS.unlink(folder + '/' + name);
                }
            }
            FS.rmdir(folder);
        } catch (err) {
            // The program removed it, or put something in it.
        }
    }
    folders = [];
    for (const name of FS.readdir(cwd)) {
        if (name !== '.' && name !== '..' && FS.isFile(FS.stat(cwd + '/' + name).mode)) {
            FS.unlink(cwd + '/' + name);
        }
    }
    const given = {};
    for (const file of files || []) {
        const parts = file.name.split('/').slice(0, -1);
        parts.forEach((part, i) => {
            const folder = cwd + '/' + parts.slice(0, i + 1).join('/');
            if (!folders.includes(folder)) {
                FS.mkdirTree(folder);
                folders.push(folder);
            }
        });
        const bytes = file.encoding ? Uint8Array.from(atob(file.text), (c) => c.charCodeAt(0))
            : new TextEncoder().encode(file.text);
        FS.writeFile(cwd + '/' + file.name, bytes);
        given[file.name] = bytes;
    }
    return given;
};
const base64Of = (bytes) => {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(binary);
};
// A PNG image (by its content) in base64, as the CodeLab runner sends it: without data when it is over 1 MB or 16 million
// pixels. null: no PNG image.
const pngOf = (bytes) => {
    if (bytes.length < 24 || String.fromCharCode(...bytes.subarray(0, 8)) !== '\\x89PNG\\r\\n\\x1a\\n') {
        return null;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const png = {text: '', size: bytes.length, type: 'image/png'};
    if (bytes.length <= 1048576 && view.getUint32(16) * view.getUint32(20) <= 16000000) {
        png.data = base64Of(bytes);
    }
    return png;
};
// Whether bytes are no text, by the rule of the CodeLab runner (as isBinary of tiny_codelab/hexview-lazy).
const isBinary = (bytes) => {
    try {
        return /[\\x00-\\x06\\x0E-\\x1A\\x1C-\\x1F]/.test(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    } catch (err) {
        return true;
    }
};
// The files the program made or changed: as text, or in base64 when they are binary; at most ${MAX_FILE_SIZE} characters
// or bytes each, at most 20.
const changedFiles = (given) => {
    const FS = pyodide.FS;
    const cwd = FS.cwd();
    const out = [];
    for (const name of FS.readdir(cwd).sort()) {
        const path = cwd + '/' + name;
        if (name === '.' || name === '..' || !FS.isFile(FS.stat(path).mode) || out.length >= 20) {
            continue;
        }
        const bytes = FS.readFile(path);
        const before = given[name];
        if (before && before.length === bytes.length && before.every((b, i) => b === bytes[i])) {
            continue;
        }
        const png = pngOf(bytes);
        if (png) {
            out.push({name, ...png});
            continue;
        }
        const binary = isBinary(bytes);
        const text = binary ? '' : new TextDecoder('utf-8', {ignoreBOM: true}).decode(bytes);
        const file = {name, text: text.slice(0, ${MAX_FILE_SIZE}), size: text.length};
        if (binary || /\\.(bin|dat)$/i.test(name)) {
            file.size = bytes.length;
            file.type = '${BINARY_TYPE}';
            file.data = base64Of(bytes.subarray(0, ${MAX_BINARY_SIZE}));
        }
        out.push(file);
    }
    return out;
};
onmessage = async(e) => {
    const m = e.data;
    if (m.type === 'line' && pendingLine) {
        const resolve = pendingLine;
        pendingLine = null;
        resolve(m.text);
    } else if (m.type === 'breakpoints') {
        setBreakpointMap(m.lines);
    } else if (m.type === 'watches') {
        setWatchList(m.expressions);
        if (pendingStep) {
            const resolve = pendingStep;
            pendingStep = null;
            resolve('watches');
        }
    } else if (m.type === 'resume' && pendingStep) {
        self.codelab.mode = m.mode;
        const resolve = pendingStep;
        pendingStep = null;
        resolve('resume');
    } else if (m.type === 'count') {
        try {
            if (!pyodide) {
                postMessage({type: 'loading'});
                pyodide = await loadPyodide({indexURL: ${JSON.stringify(base)}});
                pyodide.setStdout(writer('out'));
                pyodide.setStderr(writer('err'));
            }
            pyodide.globals.set('__codelab_code', m.code);
            pyodide.globals.set('__codelab_stdin', m.stdin);
            pyodide.globals.set('__codelab_limit', m.limit);
            const result = await pyodide.runPythonAsync(HARNESS +
                '\\n__codelab_count(__codelab_code, __codelab_stdin, __codelab_limit)');
            postMessage({type: 'counted', result: String(result)});
        } catch (err) {
            postMessage({type: 'counted', result: JSON.stringify({status: 'error', steps: 0,
                message: String(err && err.message || err)})});
        }
    } else if (m.type === 'run') {
        try {
            if (!pyodide) {
                postMessage({type: 'loading'});
                pyodide = await loadPyodide({indexURL: ${JSON.stringify(base)}});
                pyodide.setStdout(writer('out'));
                pyodide.setStderr(writer('err'));
            }
            written = 0;
            charts = 0;
            chartsNoted = false;
            // Packages the program imports (matplotlib, numpy, pandas): only then, from the same Pyodide folder.
            if (m.packages && m.packages.length) {
                postMessage({type: 'packages', names: m.packages});
                try {
                    await pyodide.loadPackagesFromImports(m.code, {messageCallback: () => null, errorCallback: () => null});
                } catch (err) {
                    // The import then fails in the program with its own error.
                }
            }
            setBreakpointMap(m.breakpoints, true);
            setWatchList(m.watches);
            self.codelab.mode = m.step ? 'step' : 'continue';
            pyodide.globals.set('__codelab_code', m.code);
            pyodide.globals.set('__codelab_turtle_src', TURTLE);
            // The tracer slows the program down: only when it may stop.
            pyodide.globals.set('__codelab_step', m.step || breakpoints.size > 0);
            given = putFiles(m.files);
            pyodide.globals.set('__codelab_argv', ['main.py', ...(m.args || [])]);
            postMessage({type: 'started'});
            const status = await pyodide.runPythonAsync(HARNESS + '\\n__codelab_run(__codelab_code, __codelab_step)');
            postFiles();
            postMessage({type: 'done', status: status === undefined ? 'ok' : String(status)});
        } catch (err) {
            postFiles();
            postMessage({type: 'done', status: 'error', message: String(err && err.message || err)});
        }
    }
};
`;

let worker = null;
let current = null;

/**
 * Whether Python can run in this browser (JSPI is needed for input() and Step).
 *
 * @returns {boolean}
 */
export const available = () => typeof WebAssembly === 'object' && typeof WebAssembly.Suspending === 'function' &&
    typeof Worker === 'function';

/**
 * Stop the running program (the worker is ended; the next run loads Pyodide again, from the browser cache).
 */
const stopWorker = () => {
    if (worker) {
        worker.terminate();
        worker = null;
    }
    if (current) {
        const handlers = current;
        current = null;
        handlers.onDone({status: 'stopped'});
    }
};

/**
 * Handlers of a run.
 *
 * @typedef {Object} PythonHandlers
 * @property {function(): void} [onLoading] Pyodide is being loaded (the first run on a page)
 * @property {function(): void} [onStarted] the program has started
 * @property {function(string, string): void} onOutput text and stream (out or err)
 * @property {function(): void} onInput the program waits for a line (answer with sendInput)
 * @property {function(Array<Object>): void} [onTurtle] events of turtle graphics (tiny_codelab/turtle)
 * @property {function(string[]): void} [onPackages] packages the program imports are being loaded (matplotlib, numpy)
 * @property {function({svg?: string, title?: string, limit?: string}): void} [onChart] a chart of matplotlib as SVG
 *     text, or the note that a limit was reached (tiny_codelab/chart)
 * @property {function(number, string, Object<string, string>, Array, Object, ?string): void} [onLine] Step: line,
 *     function, variables, the call stack (frames of the program, innermost first: func, line, vars, refs), the heap of
 *     the memory view (tiny_codelab/memview) and, at a stop right after a return, the value returned (for the call tree)
 * @property {function(Array<{name: string, text: string, size: number}>): void} [onFiles] after the run, before onDone:
 *     the files the program made or changed in its working folder (text cut at MAX_FILE_SIZE; size is the whole length)
 * @property {function({status: string, message?: string}): void} onDone status ok, error, stopped or toolong
 */

/**
 * Run a Python program in the browser.
 *
 * @param {string} base address of the Pyodide files, ending with /
 * @param {string} code
 * @param {PythonHandlers} handlers
 * @param {boolean} step stop before the first line
 * @param {number[]} [breakpoints] lines to stop at
 * @param {Array<{name: string, text: string}>} [files] files put in the working folder before the run
 * @param {string[]} [watches] expressions evaluated at every stop
 * @param {string[]} [args] command line arguments, sys.argv[1:]
 * @returns {{sendInput: function(string): void, resume: function(string): void, setBreakpoints: function(number[]): void,
 *     setWatches: function(string[]): void, stop: function(): void}} resume with step, next, out or continue
 */
export const runPython = (base, code, handlers, step = false, breakpoints = [], files = [], watches = [], args = []) => {
    // A program still running is stopped; an idle worker keeps Pyodide loaded for the next run.
    if (current) {
        stopWorker();
    }
    if (!worker) {
        const url = URL.createObjectURL(new Blob([workerSource(base)], {type: 'text/javascript'}));
        worker = new Worker(url, {type: 'module'});
        worker.onerror = (e) => {
            const h = current;
            stopWorker();
            if (h) {
                h.onDone({status: 'error', message: e.message || 'Python could not be loaded.'});
            }
        };
    }
    const own = worker;
    current = handlers;
    let toolong = false;
    own.onmessage = (e) => {
        if (current !== handlers) {
            return;
        }
        const m = e.data;
        if (m.type === 'loading' && handlers.onLoading) {
            handlers.onLoading();
        } else if (m.type === 'started' && handlers.onStarted) {
            handlers.onStarted();
        } else if (m.type === 'out') {
            handlers.onOutput(m.text, m.stream);
        } else if (m.type === 'input') {
            handlers.onInput();
        } else if (m.type === 'line' && handlers.onLine) {
            const memory = JSON.parse(m.stack);
            const watchVals = m.watches ? JSON.parse(m.watches) : null;
            handlers.onLine(m.line, m.scope, JSON.parse(m.vars), memory.frames, memory.heap, memory.ret, watchVals);
        } else if (m.type === 'watches') {
            handlers.onWatches?.(JSON.parse(m.watches || '[]'));
        } else if (m.type === 'turtle') {
            handlers.onTurtle?.(JSON.parse(m.events));
        } else if (m.type === 'packages') {
            handlers.onPackages?.(m.names);
        } else if (m.type === 'chart') {
            handlers.onChart?.({svg: m.svg, title: m.title, limit: m.limit});
        } else if (m.type === 'files') {
            handlers.onFiles?.(m.files);
        } else if (m.type === 'toolong') {
            toolong = true;
        } else if (m.type === 'done') {
            current = null;
            handlers.onDone(toolong ? {status: 'toolong'} : {status: m.status, message: m.message});
        }
    };
    own.postMessage({type: 'run', code, step, breakpoints, files, watches, args, packages: neededPackages(code)});
    return {
        sendInput: (text) => own.postMessage({type: 'line', text}),
        resume: (mode) => own.postMessage({type: 'resume', mode}),
        setBreakpoints: (lines) => own.postMessage({type: 'breakpoints', lines}),
        setWatches: (expressions) => own.postMessage({type: 'watches', expressions}),
        stop: () => {
            if (current === handlers) {
                stopWorker();
            }
        },
    };
};

/**
 * Count the lines a Python program runs for one input, without showing its output (the complexity chart). A program
 * that is running is stopped first.
 *
 * @param {string} base address of the Pyodide files, ending with /
 * @param {string} code
 * @param {string} stdin lines given to input(); after them input() raises EOFError
 * @param {number} limit most lines; more ends with the status toolong
 * @returns {Promise<{status: string, steps: number, message: string}>} status ok, toolong or error
 */
export const countLines = (base, code, stdin, limit) => new Promise((resolve) => {
    if (current) {
        stopWorker();
    }
    if (!worker) {
        const url = URL.createObjectURL(new Blob([workerSource(base)], {type: 'text/javascript'}));
        worker = new Worker(url, {type: 'module'});
    }
    const own = worker;
    own.onerror = (e) => {
        stopWorker();
        resolve({status: 'error', steps: 0, message: e.message || 'Python could not be loaded.'});
    };
    own.onmessage = (e) => {
        if (e.data.type === 'counted') {
            resolve(JSON.parse(e.data.result));
        }
    };
    own.postMessage({type: 'count', code, stdin, limit});
});
