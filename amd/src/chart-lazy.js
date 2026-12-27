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
 * Charts of matplotlib for Python in the browser: the packages a program imports (matplotlib, numpy, pandas) are
 * loaded only when it imports them, plt.show() sends each figure as SVG text (tiny_codelab/python), and the figures
 * are shown under the console as images (an img of a blob, so no script of the SVG runs), with their title and
 * buttons to download them as SVG and PNG.
 *
 * @module     tiny_codelab/chart-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Most charts of one run, and the largest SVG of a chart (characters). */
export const MAX_CHARTS = 10;
export const MAX_CHART_SIZE = 2 * 1024 * 1024;

/** Packages of Pyodide loaded on demand (the import name). */
const PACKAGES = ['matplotlib', 'numpy', 'pandas', 'scipy', 'sympy', 'networkx', 'sklearn', 'PIL'];

/**
 * A program without its comments and the text of its strings (so an import inside a string is not one).
 *
 * @param {string} code
 * @returns {string}
 */
export const stripStrings = (code) => {
    let out = '';
    let i = 0;
    const text = String(code || '');
    while (i < text.length) {
        const c = text[i];
        if (c === '#') {
            while (i < text.length && text[i] !== '\n') {
                i++;
            }
        } else if (c === '"' || c === "'") {
            const end = text.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
            // A string of one quote ends at the end of its line too.
            const stops = (at) => text.startsWith(end, at) || (end.length === 1 && text[at] === '\n');
            i += end.length;
            while (i < text.length && !stops(i)) {
                i += text[i] === '\\' ? 2 : 1;
            }
            i += end.length;
            out += '""';
        } else {
            out += c;
            i++;
        }
    }
    return out;
};

/**
 * The packages to load before a program runs: those of PACKAGES it imports (import x, import x.y as z, from x import
 * y, also several in one import statement).
 *
 * @param {string} code
 * @returns {string[]} in the order of PACKAGES
 */
export const neededPackages = (code) => {
    const found = new Set();
    const plain = stripStrings(code);
    for (const [, names] of plain.matchAll(/^[ \t]*import[ \t]+([^\n;]+)/gm)) {
        names.split(',').forEach((name) => found.add(name.trim().split(/[.\s]/)[0]));
    }
    for (const [, name] of plain.matchAll(/^[ \t]*from[ \t]+([A-Za-z_]\w*)/gm)) {
        found.add(name);
    }
    return PACKAGES.filter((name) => found.has(name));
};

/**
 * A file name for a chart: its title in safe characters, or chart-N.
 *
 * @param {string} title
 * @param {number} number
 * @param {string} extension
 * @returns {string}
 */
export const chartFileName = (title, number, extension) => {
    const base = String(title || '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
    return `${base || `chart-${number}`}.${extension}`;
};

/**
 * Start the download of a blob under a file name.
 *
 * @param {Blob} blob
 * @param {string} name
 */
const download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * The address of an image a program made: a data: address for an <img>. Never a blob: address or a part of the page: an
 * SVG file can hold scripts, and a blob: address opened in a new tab would run them as this site.
 *
 * @param {{name: string, text: string, size: number, type?: string, data?: string}} file a file after a run
 * @returns {string} '' when the file is no image (or its data did not come)
 */
export const imageSource = ({name, text, size, type, data}) => {
    const base64 = typeof data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(data) ? data : '';
    if (type === 'image/png') {
        return base64.startsWith('iVBORw0KGgo') ? `data:image/png;base64,${base64}` : '';
    }
    if (!/\.svg$/i.test(name) || !/<svg[\s>]/.test(text)) {
        return '';
    }
    if (size > text.length) {
        return base64 ? `data:image/svg+xml;base64,${base64}` : '';
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
};

/**
 * An image a program made, with its name and a button that downloads it. A broken image is taken away.
 *
 * @param {Object<string, string>} s strings chartpng, chartsvg
 * @param {string} name of the file
 * @param {string} src see imageSource
 * @returns {HTMLElement}
 */
export const imageFigure = (s, name, src) => {
    const figure = document.createElement('figure');
    figure.className = 'tiny_codelab-chart';
    const img = document.createElement('img');
    img.alt = name;
    img.className = 'tiny_codelab-chart-img';
    img.addEventListener('error', () => figure.remove());
    img.src = src;
    const caption = document.createElement('figcaption');
    caption.className = 'tiny_codelab-chart-caption';
    const label = document.createElement('span');
    label.textContent = name;
    const link = document.createElement('a');
    link.className = 'btn btn-sm btn-outline-secondary';
    link.href = src;
    link.download = name;
    link.textContent = src.startsWith('data:image/png') ? s.chartpng : s.chartsvg;
    caption.append(label, link);
    figure.append(img, caption);
    return figure;
};

export class ChartView {
    /**
     * The charts of a run, under the console (not on the page until the first chart).
     *
     * @param {Object<string, string>} s strings chart, chartsvg, chartpng, chartlimit, chartsize
     */
    constructor(s) {
        this.s = s;
        this.root = document.createElement('div');
        this.root.className = 'tiny_codelab-charts';
        this.urls = [];
        this.count = 0;
    }

    /**
     * Show a chart, or a note when the run made too many or one is too large.
     *
     * @param {{svg?: string, title?: string, limit?: string}} chart
     */
    add(chart) {
        if (chart.limit) {
            const note = document.createElement('p');
            note.className = 'tiny_codelab-chart-note';
            note.textContent = chart.limit === 'size'
                ? this.s.chartsize.replace('{$a}', String(MAX_CHART_SIZE / 1024 / 1024))
                : this.s.chartlimit.replace('{$a}', String(MAX_CHARTS));
            this.root.append(note);
            return;
        }
        const number = ++this.count;
        const title = String(chart.title || '').trim() || this.s.chart.replace('{$a}', String(number));
        const blob = new Blob([chart.svg], {type: 'image/svg+xml'});
        const url = URL.createObjectURL(blob);
        this.urls.push(url);
        const figure = document.createElement('figure');
        figure.className = 'tiny_codelab-chart';
        const img = document.createElement('img');
        img.src = url;
        img.alt = title;
        img.className = 'tiny_codelab-chart-img';
        const caption = document.createElement('figcaption');
        caption.className = 'tiny_codelab-chart-caption';
        const name = document.createElement('span');
        name.textContent = title;
        const svgButton = this.button(this.s.chartsvg, () => download(blob, chartFileName(chart.title, number, 'svg')));
        const pngButton = this.button(this.s.chartpng, () => this.png(img, chartFileName(chart.title, number, 'png')));
        caption.append(name, svgButton, pngButton);
        figure.append(img, caption);
        this.root.append(figure);
    }

    /**
     * A small button of a chart.
     *
     * @param {string} label
     * @param {function(): void} action
     * @returns {HTMLButtonElement}
     */
    button(label, action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-sm btn-outline-secondary';
        button.textContent = label;
        button.addEventListener('click', action);
        return button;
    }

    /**
     * Download a chart as PNG: drawn on a canvas at twice its size, on white.
     *
     * @param {HTMLImageElement} img
     * @param {string} name
     */
    png(img, name) {
        const draw = () => {
            const width = img.naturalWidth || img.width || 640;
            const height = img.naturalHeight || img.height || 480;
            const canvas = document.createElement('canvas');
            canvas.width = width * 2;
            canvas.height = height * 2;
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => blob && download(blob, name), 'image/png');
        };
        if (img.complete) {
            draw();
        } else {
            img.addEventListener('load', draw, {once: true});
        }
    }

    /**
     * Free the images (the console is emptied for the next run).
     */
    dispose() {
        this.urls.forEach((url) => URL.revokeObjectURL(url));
        this.urls = [];
    }
}
