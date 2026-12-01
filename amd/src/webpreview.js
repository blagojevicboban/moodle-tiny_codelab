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
 * Sandboxed live preview of HTML, CSS and JavaScript examples inside the browser (no server required).
 *
 * Security: the preview runs in an <iframe sandbox="allow-scripts allow-forms"> WITHOUT allow-same-origin, so user
 * scripts execute in an opaque null origin and cannot access Moodle cookies, DOM, storage or sesskey.
 *
 * The page of the preview is put together from the main HTML and the CSS and JS files of the example; a map of its
 * lines gives for each line the file and the line it comes from, so an error of the page (window.onerror, a rejected
 * promise, console.error) is shown with the tab and the line where it is: "app.js, line 3". Buttons over the preview
 * show it as wide as a phone, a tablet or the whole width.
 *
 * @module     tiny_codelab/webpreview
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';
import {component} from './common';

let previewCounter = 0;

/** Widths of the preview: the key of its string, and the width in pixels (0: the whole width). */
export const WIDTHS = [
    {key: 'phone', width: 375},
    {key: 'tablet', width: 768},
    {key: 'desktop', width: 0},
];

/** Where the chosen width is kept for the next previews. */
const WIDTH_KEY = 'tiny_codelab_webwidth';

/** A linked stylesheet (1: its file) or a script with a src (2: its file). */
const LINKED = new RegExp('<link\\b[^>]*\\bhref\\s*=\\s*["\']([^"\']+)["\'][^>]*>|' +
    '<script\\b[^>]*\\bsrc\\s*=\\s*["\']([^"\']+)["\'][^>]*>\\s*<\\/script>', 'gi');

/**
 * Escape closing </script> tags inside an inline script body.
 *
 * @param {string} text
 * @returns {string}
 */
const safeScript = (text) => String(text || '').replace(/<\/script/gi, '<\\/script');

/**
 * Escape closing </style> tags inside an inline style body.
 *
 * @param {string} text
 * @returns {string}
 */
const safeStyle = (text) => String(text || '').replace(/<\/style/gi, '<\\/style');

/**
 * Small console/error bridge injected into the preview document so console output and runtime errors appear below
 * the preview frame via postMessage. Errors and console.error also send the lines of the page from the stack
 * ("about:srcdoc:12:5"), which the line map turns into a file and a line. It is one line of the page.
 *
 * @param {string} id unique preview identifier
 * @returns {string}
 */
const consoleBridge = (id) => {
    const safeId = JSON.stringify(id);
    return '<script>(function(){' +
        `var id=${safeId};` +
        'function lines(s){var r=[],m,re=/srcdoc:(\\d+):\\d+/g;s=String(s||"");while((m=re.exec(s))){r.push(+m[1]);}' +
        'return r;}' +
        'function text(args){var t=[];for(var i=0;i<args.length;i++){var a=args[i];' +
        'try{t.push(a instanceof Error?String(a):typeof a==="object"&&a!==null?JSON.stringify(a):String(a));}' +
        'catch(e){t.push(String(a));}}return t.join(" ");}' +
        'function send(level,msg,at){try{parent.postMessage({codelabPreviewId:id,level:level,text:msg,lines:at||[]},' +
        '"*");}catch(e){}}' +
        '["log","warn","error","info"].forEach(function(m){var orig=console[m];' +
        'console[m]=function(){send(m,text(arguments),m==="error"?lines(new Error().stack):[]);' +
        'if(orig){orig.apply(console,arguments);}};});' +
        'window.addEventListener("error",function(e){send("error",e.message,' +
        '(e.lineno?[e.lineno]:[]).concat(lines(e.error&&e.error.stack)));});' +
        'window.addEventListener("unhandledrejection",function(e){var r=e.reason;' +
        'send("error",text([r]),lines(r&&r.stack));});' +
        '})();</script>';
};

/**
 * A piece of the page and where it comes from.
 *
 * @typedef {Object} Piece
 * @property {string} text
 * @property {string} [file] the file of the example; none for what the preview adds
 * @property {number} [line] the line of the file where the text starts
 */

/**
 * Lines in a text before an offset.
 *
 * @param {string} text
 * @param {number} offset
 * @returns {number}
 */
const linesBefore = (text, offset) => (text.slice(0, offset).match(/\n/g) || []).length;

/**
 * Find a pattern in the first piece of a file that has it, and put pieces in place of the match.
 *
 * @param {Piece[]} pieces
 * @param {string} file only pieces of this file are searched
 * @param {RegExp} re
 * @param {function(Piece): Piece[]} make the pieces for the match, given as a piece of the file
 * @returns {boolean} whether the pattern was found
 */
const spliceAt = (pieces, file, re, make) => {
    for (let i = 0; i < pieces.length; i++) {
        const piece = pieces[i];
        const m = piece.file === file ? re.exec(piece.text) : null;
        if (!m) {
            continue;
        }
        const end = m.index + m[0].length;
        const match = {text: m[0], file, line: piece.line + linesBefore(piece.text, m.index)};
        const after = {text: piece.text.slice(end), file, line: piece.line + linesBefore(piece.text, end)};
        pieces.splice(i, 1, {text: piece.text.slice(0, m.index), file, line: piece.line}, ...make(match), after);
        return true;
    }
    return false;
};

/**
 * The pieces of an inline style or script with the text of a file.
 *
 * @param {string} tag style or script
 * @param {string} name
 * @param {string} text
 * @returns {Piece[]}
 */
const inline = (tag, name, text) => [{text: `<${tag}>\n`},
    {text: tag === 'style' ? safeStyle(text) : safeScript(text), file: name, line: 1}, {text: `\n</${tag}>`}];

/**
 * For each line of a page (from 1), the file and the line it comes from: the file of the first character of the line.
 *
 * @param {Piece[]} pieces
 * @returns {Array<?{file: string, line: number}>} index 0 is unused; null for lines the preview adds
 */
const lineMap = (pieces) => {
    const map = [null];
    let atStart = true;
    pieces.forEach((piece) => {
        const parts = piece.text.split('\n');
        parts.forEach((part, i) => {
            const last = i === parts.length - 1;
            if (atStart && (part !== '' || !last)) {
                map.push(piece.file ? {file: piece.file, line: piece.line + i} : null);
                atStart = false;
            }
            if (!last) {
                atStart = true;
            }
        });
    });
    return map;
};

/**
 * Assemble a complete HTML document from the main HTML code and optional companion CSS/JS files, with the map of its
 * lines. Linked <link href="style.css"> and <script src="script.js"> tags are inlined; unlinked .css and .js companion
 * files are injected automatically into <head> and before </body>.
 *
 * @param {string} html main HTML content
 * @param {Array<{name: string, text: string}>} [files] companion files
 * @param {string} [previewId] when given, injects the console postMessage bridge
 * @param {string} [mainName] name of the main HTML file
 * @returns {{doc: string, lines: Array<?{file: string, line: number}>}}
 */
export const assembleHtml = (html, files = [], previewId = '', mainName = 'index.html') => {
    const source = String(html || '');
    const list = Array.isArray(files) ? files : [];
    const byName = new Map(list.map((f) => [String(f.name || '').toLowerCase(), f]));
    const used = new Set();

    // The main HTML, with the linked stylesheets and scripts of the example put in place of their tags.
    let pieces = [];
    let from = 0;
    for (const m of source.matchAll(LINKED)) {
        const key = (m[1] || m[2]).replace(/^\.\//, '').toLowerCase();
        const file = byName.get(key);
        if (!file || !key.endsWith(m[1] ? '.css' : '.js')) {
            continue;
        }
        used.add(key);
        pieces.push({text: source.slice(from, m.index), file: mainName, line: 1 + linesBefore(source, from)});
        pieces.push(...inline(m[1] ? 'style' : 'script', file.name, file.text));
        from = m.index + m[0].length;
    }
    pieces.push({text: source.slice(from), file: mainName, line: 1 + linesBefore(source, from)});

    // The files that are not linked: styles at the end of <head>, scripts at the end of <body>.
    const extraCss = [];
    const extraJs = [];
    for (const file of list) {
        const key = String(file.name || '').toLowerCase();
        if (used.has(key)) {
            continue;
        }
        if (key.endsWith('.css')) {
            extraCss.push(inline('style', file.name, file.text));
        } else if (key.endsWith('.js')) {
            extraJs.push(inline('script', file.name, file.text));
        }
    }
    const joinLines = (groups) => groups.flatMap((group, i) => (i ? [{text: '\n'}, ...group] : group));
    const headAdd = joinLines([...(previewId ? [[{text: consoleBridge(previewId)}]] : []), ...extraCss]);
    const bodyAdd = joinLines(extraJs);

    if (/<html\b/i.test(source)) {
        if (headAdd.length && !spliceAt(pieces, mainName, /<head\b[^>]*>/i, (tag) => [tag, {text: '\n'}, ...headAdd])) {
            spliceAt(pieces, mainName, /<html\b[^>]*>/i,
                (tag) => [tag, {text: '\n<head>\n'}, ...headAdd, {text: '\n</head>'}]);
        }
        if (bodyAdd.length && !spliceAt(pieces, mainName, /<\/body>/i, (tag) => [...bodyAdd, {text: '\n'}, tag])) {
            pieces.push({text: '\n'}, ...bodyAdd);
        }
    } else {
        pieces = [{text: '<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n'}, ...headAdd,
            {text: '\n</head>\n<body>\n'}, ...pieces, {text: '\n'}, ...bodyAdd, {text: '\n</body>\n</html>'}];
    }
    return {doc: pieces.map((p) => p.text).join(''), lines: lineMap(pieces)};
};

/**
 * Assemble a complete HTML document (see assembleHtml).
 *
 * @param {string} html main HTML content
 * @param {Array<{name: string, text: string}>} [files] companion files
 * @param {string} [previewId] when given, injects the console postMessage bridge
 * @returns {string}
 */
export const buildHtmlDocument = (html, files = [], previewId = '') => assembleHtml(html, files, previewId).doc;

/**
 * Where an error of the page is: the first of its lines that belongs to a file of the example.
 *
 * @param {number[]} lines lines of the page, from the error or its stack
 * @param {Array<?{file: string, line: number}>} map of assembleHtml
 * @returns {?{file: string, line: number}}
 */
export const errorPlace = (lines, map) => {
    for (const line of Array.isArray(lines) ? lines : []) {
        const place = map[line];
        if (place) {
            return place;
        }
    }
    return null;
};

/**
 * The width chosen last (localStorage may be unavailable).
 *
 * @returns {string}
 */
const storedWidth = () => {
    try {
        const key = window.localStorage.getItem(WIDTH_KEY);
        return WIDTHS.some((w) => w.key === key) ? key : 'desktop';
    } catch (e) {
        return 'desktop';
    }
};

/**
 * Keep the chosen width.
 *
 * @param {string} key
 */
const storeWidth = (key) => {
    try {
        window.localStorage.setItem(WIDTH_KEY, key);
    } catch (e) {
        // Private mode: this preview only.
    }
};

/**
 * Render an HTML/CSS/JS live preview inside the console panel using a strictly sandboxed iframe.
 *
 * @param {HTMLElement} panel
 * @param {string} html
 * @param {Array<{name: string, text: string}>} [files]
 * @param {Object} [options]
 * @param {string} [options.mainName] name of the main HTML file (index.html)
 * @param {function(string, number): void} [options.onLine] called with a file and a line when the user clicks the
 *     place of an error
 * @returns {Promise<void>}
 */
export const showWebPreview = async(panel, html, files = [], {mainName = 'index.html', onLine = null} = {}) => {
    const id = `cl_preview_${++previewCounter}_${Date.now()}`;
    const keys = ['webpreview_title', 'webpreview_widths', 'webpreview_at'];
    const values = await getStrings([...keys.map((key) => ({key, component})),
        ...WIDTHS.map((w) => ({key: `webpreview_${w.key}`, component, ...(w.width ? {param: w.width} : {})}))]);
    const s = Object.fromEntries([...keys, ...WIDTHS.map((w) => `webpreview_${w.key}`)].map((key, i) => [key, values[i]]));
    const {doc, lines} = assembleHtml(html, files, id, mainName);
    panel.replaceChildren();

    const iframe = document.createElement('iframe');
    iframe.className = 'tiny_codelab-webpreview';
    iframe.setAttribute('sandbox', 'allow-scripts allow-forms');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.title = s.webpreview_title;
    iframe.srcdoc = doc;

    // Phone, tablet or the whole width: the page is laid out for that width, as on the device.
    const bar = document.createElement('div');
    bar.className = 'btn-group btn-group-sm tiny_codelab-webpreview-widths';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', s.webpreview_widths);
    const stage = document.createElement('div');
    stage.className = 'tiny_codelab-webpreview-stage';
    const setWidth = (key) => {
        const {width} = WIDTHS.find((w) => w.key === key);
        iframe.style.width = width ? `${width}px` : '';
        stage.classList.toggle('tiny_codelab-webpreview-device', width > 0);
        bar.querySelectorAll('button').forEach((b) => {
            const on = b.dataset.width === key;
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            b.classList.toggle('active', on);
        });
    };
    WIDTHS.forEach((w) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-outline-secondary';
        b.dataset.width = w.key;
        b.textContent = s[`webpreview_${w.key}`];
        b.addEventListener('click', () => {
            storeWidth(w.key);
            setWidth(w.key);
        });
        bar.append(b);
    });
    stage.append(iframe);

    const log = document.createElement('div');
    log.className = 'tiny_codelab-webconsole';
    log.setAttribute('role', 'log');
    log.hidden = true;

    const onMessage = (event) => {
        if (!iframe.isConnected) {
            window.removeEventListener('message', onMessage);
            return;
        }
        if (event.source !== iframe.contentWindow) {
            return;
        }
        const data = event.data;
        if (!data || data.codelabPreviewId !== id) {
            return;
        }
        log.hidden = false;
        const line = document.createElement('div');
        line.className = data.level === 'error' ? 'tiny_codelab-console-error' : '';
        const place = data.level === 'error' ? errorPlace(data.lines, lines) : null;
        if (place) {
            const label = s.webpreview_at.replace('{$a->file}', place.file).replace('{$a->line}', String(place.line));
            const at = document.createElement(onLine ? 'button' : 'strong');
            at.className = `tiny_codelab-webconsole-at me-1${onLine ? ' btn btn-link btn-sm p-0 align-baseline' : ''}`;
            at.textContent = `${label}:`;
            if (onLine) {
                at.type = 'button';
                at.addEventListener('click', () => onLine(place.file, place.line));
            }
            line.append(at);
        }
        line.append(document.createTextNode(String(data.text || '')));
        log.append(line);
    };
    window.addEventListener('message', onMessage);

    setWidth(storedWidth());
    panel.append(bar, stage, log);
    panel.hidden = false;
};
