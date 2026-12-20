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
 * Interactive SVG ER diagram viewer and editor (Crow's Foot and Chen notations) with drag-and-drop layout,
 * pan/zoom/pinch, keyboard accessibility, query JOIN highlighting, schema linting and SVG/PNG export.
 *
 * @module     tiny_codelab/erdiagram
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import {component} from './common';
import {
    parseDdl,
    applyTableCreate,
    applyTableUpdate,
    applyTableDelete,
    replaceTableInserts,
    extractQueryJoins,
    lintSchema,
    syncColumnKeyFlags,
} from './sqlddl-lazy';
import {openTableModal, openRelationModal, openDataModal} from './ermodals-lazy';
import {csvToTable} from './sqlgen';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TABLE_W = 228;
const HEAD_H = 30;
const ROW_H = 24;
const PAD_X = 76;
const PAD_Y = 46;
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.5;
const KEY_STEP = 20;

let erSeq = 0;
let cachedStrings = null;

/**
 * Load all UI strings for the ER diagram once.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    if (!cachedStrings) {
        const keys = [
            'erdiagram', 'eraddtable', 'eredittable', 'eraddrelation', 'erautolayout', 'erfit',
            'ercrowsfoot', 'erchen', 'ereditdata', 'erremovecol', 'ercolname', 'ercoltype',
            'ercoldefault', 'ertableinvalid', 'errelationinvalid', 'erlocked', 'erlintcount', 'erroutines', 'ercsvinvalid',
            'erlintmissingpk', 'erlintfkmismatch', 'erlintvarchar', 'erlintcircular',
            'erlintinsert', 'erlintlocked', 'erarialocked', 'erariatable', 'erbtndata', 'erbtnedit', 'erview',
        ];
        const values = await getStrings(keys.map((key) => ({key, component})));
        cachedStrings = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    }
    return cachedStrings;
};

/**
 * Create an SVG element with attributes.
 *
 * @param {string} tag
 * @param {Object<string, string|number>} [attrs={}]
 * @returns {SVGElement}
 */
const svgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
};

/**
 * Compute table box height in Crow's Foot notation.
 *
 * @param {Object} table
 * @returns {number}
 */
const tableHeight = (table) => HEAD_H + Math.max(1, table.columns.length) * ROW_H + 6;

/**
 * Determine cardinality label ('1:1', '1:N' or '0..N') for a foreign key.
 *
 * @param {Object} table
 * @param {Object} fk
 * @returns {string}
 */
export const relationCardinality = (table, fk) => {
    const firstCol = (fk.columns || [])[0] || '';
    const col = table.columns.find((c) => c.name.toLowerCase() === firstCol.toLowerCase());
    if (!col) {
        return '1:N';
    }
    const isSolePk = table.primaryKey.length === 1 && table.primaryKey[0].toLowerCase() === col.name.toLowerCase();
    if (col.unique || isSolePk) {
        return '1:1';
    }
    return col.notNull ? '1:N' : '0..N';
};

/**
 * Compute a topological left-to-right auto-layout placing parent (referenced) tables in earlier columns.
 *
 * @param {Array<Object>} tables
 * @returns {Object<string, {x: number, y: number}>}
 */
export const computeAutoLayout = (tables) => {
    const byName = new Map();
    tables.forEach((t) => byName.set(t.name.toLowerCase(), t));

    const depth = new Map();
    const visiting = new Set();

    const getDepth = (nameLow) => {
        if (depth.has(nameLow)) {
            return depth.get(nameLow);
        }
        if (visiting.has(nameLow)) {
            return 0;
        }
        visiting.add(nameLow);
        const tbl = byName.get(nameLow);
        let d = 0;
        for (const fk of (tbl?.foreignKeys || [])) {
            const refLow = (fk.refTable || '').toLowerCase();
            if (byName.has(refLow) && refLow !== nameLow) {
                d = Math.max(d, getDepth(refLow) + 1);
            }
        }
        visiting.delete(nameLow);
        depth.set(nameLow, d);
        return d;
    };

    const layers = new Map();
    tables.forEach((t) => {
        const low = t.name.toLowerCase();
        const d = getDepth(low);
        if (!layers.has(d)) {
            layers.set(d, []);
        }
        layers.get(d).push(t);
    });

    const positions = {};
    const sortedLayers = [...layers.keys()].sort((a, b) => a - b);
    sortedLayers.forEach((layerIdx, colIdx) => {
        let y = 24;
        const x = 24 + colIdx * (TABLE_W + PAD_X);
        for (const tbl of layers.get(layerIdx)) {
            positions[tbl.name.toLowerCase()] = {x, y};
            y += tableHeight(tbl) + PAD_Y;
        }
    });
    return positions;
};

/**
 * Build a screen-reader aria-label describing a table, its columns and foreign keys.
 *
 * @param {Object} table
 * @param {Object<string, string>} s
 * @returns {string}
 */
export const tableAriaLabel = (table, s) => {
    const cols = table.columns.map((c) => {
        const flags = [c.pk ? 'PK' : '', c.fk ? 'FK' : ''].filter(Boolean).join('/');
        return flags ? `${c.name} ${c.type} (${flags})` : `${c.name} ${c.type}`;
    }).join(', ');
    const base = (s.erariatable || '{$a->name}: {$a->cols}')
        .replace('{$a->name}', table.name)
        .replace('{$a->cols}', cols);
    return table.locked ? `${base} (${s.erarialocked || 'locked'})` : base;
};

/**
 * Format a linter warning into a localized user-facing string.
 *
 * @param {Object} w
 * @param {Object<string, string>} s
 * @returns {string}
 */
const formatLintWarning = (w, s) => {
    const map = {
        'missing_pk': s.erlintmissingpk,
        'fk_type_mismatch': s.erlintfkmismatch,
        'varchar_no_length': s.erlintvarchar,
        'circular_fk': s.erlintcircular,
        'insert_mismatch': s.erlintinsert,
        'locked_alter': s.erlintlocked,
        'locked_drop': s.erlintlocked,
        'locked_recreate': s.erlintlocked,
    };
    const tmpl = map[w.code] || '{$a}';
    return `${w.table}: ${tmpl.replace('{$a}', w.detail || w.table)}`;
};

/**
 * Trigger a browser file download for a Blob.
 *
 * @param {Blob} blob
 * @param {string} filename
 */
const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Interactive ER Diagram controller.
 */
export class ErDiagram {
    /**
     * @param {Object} options
     * @param {HTMLElement} options.host
     * @param {boolean} [options.editable=false]
     * @param {boolean} [options.lockSetup=true]
     * @param {Object<string, {x: number, y: number}>} [options.initialLayout={}]
     * @param {?function(Object): void} [options.onLayoutChange=null]
     * @param {?function({sql: string, range: ?Object, replacement: string}): void} [options.onSqlEdit=null]
     * @param {function(): string} [options.getSql]
     * @param {function(): string} [options.getSetup]
     */
    constructor({
        host,
        editable = false,
        lockSetup = true,
        initialLayout = {},
        onLayoutChange = null,
        onSqlEdit = null,
        getSql = () => '',
        getSetup = () => '',
    }) {
        this.host = host;
        this.editable = editable;
        this.lockSetup = lockSetup;
        this.positions = {...initialLayout};
        this.onLayoutChange = onLayoutChange;
        this.onSqlEdit = onSqlEdit;
        this.getSql = getSql;
        this.getSetup = getSetup;

        this.notation = 'crowsfoot';
        this.zoom = 1;
        this.panX = 0;
        this.panY = 0;
        this.model = {tables: [], inserts: [], errors: [], hasSyntaxError: false};
        this.lintWarnings = [];
        this.queryHighlight = {tables: new Set(), columns: new Set(), joins: []};
        this.strings = {};
        this.svg = null;
        this.viewport = null;
        this.root = null;
        this.hasFitted = false;
        this.activePointers = new Map();
        this.pinchDist = 0;
    }

    /**
     * Render the ER panel Mustache template and wire all controls.
     *
     * @returns {Promise<void>}
     */
    async init() {
        this.strings = await loadStrings();
        const uniqid = `er${++erSeq}`;
        const {html, js} = await Templates.renderForPromise('tiny_codelab/er_panel', {
            editable: this.editable,
            uniqid,
        });
        Templates.replaceNodeContents(this.host, html, js);
        this.root = this.host.querySelector('[data-region="er-root"]');
        this.canvas = this.root.querySelector('[data-region="canvas"]');
        this.emptyEl = this.root.querySelector('[data-region="empty"]');
        this.syntaxEl = this.root.querySelector('[data-region="syntax-status"]');
        this.syntaxText = this.syntaxEl?.textContent || '';
        this.lintBtn = this.root.querySelector('[data-region="lint-btn"]');
        this.lintList = this.root.querySelector('[data-region="lint-list"]');

        this.wireToolbar();
        this.wireCanvasPanZoom();
        this.update(this.getSql(), this.getSetup());
    }

    /**
     * Wire toolbar button actions.
     */
    wireToolbar() {
        const on = (action, fn) => this.root.querySelector(`[data-action="${action}"]`)?.addEventListener('click', fn);

        on('add-table', () => this.handleAddTable());
        on('add-relation', () => this.handleAddRelation());
        on('import-csv', () => this.root.querySelector('[data-region="csv-file"]')?.click());
        this.root.querySelector('[data-region="csv-file"]')?.addEventListener('change', (e) => this.handleImportCsv(e.target));
        on('notation-crowsfoot', () => this.setNotation('crowsfoot'));
        on('notation-chen', () => this.setNotation('chen'));
        on('auto-layout', () => {
            this.positions = computeAutoLayout(this.model.tables);
            this.notifyLayout();
            this.render();
            this.fitToView();
        });
        on('fit', () => this.fitToView());
        on('zoom-in', () => this.setZoom(this.zoom * 1.2));
        on('zoom-out', () => this.setZoom(this.zoom / 1.2));
        on('export-svg', () => this.exportSvg());
        on('export-png', () => this.exportPng());
        on('toggle-lint', () => {
            this.lintList.hidden = !this.lintList.hidden;
        });
    }

    /**
     * Switch between Crow's Foot and Chen notation.
     *
     * @param {'crowsfoot'|'chen'} mode
     */
    setNotation(mode) {
        this.notation = mode;
        const cf = this.root.querySelector('[data-action="notation-crowsfoot"]');
        const ch = this.root.querySelector('[data-action="notation-chen"]');
        cf?.classList.toggle('active', mode === 'crowsfoot');
        cf?.setAttribute('aria-pressed', String(mode === 'crowsfoot'));
        ch?.classList.toggle('active', mode === 'chen');
        ch?.setAttribute('aria-pressed', String(mode === 'chen'));
        this.render();
        this.fitToView();
    }

    /**
     * Update zoom level clamped to [MIN_ZOOM, MAX_ZOOM].
     *
     * @param {number} nextZoom
     */
    setZoom(nextZoom) {
        this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
        this.applyTransform();
    }

    /**
     * Apply current pan and zoom transform to the SVG viewport group.
     */
    applyTransform() {
        if (this.viewport) {
            this.viewport.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.zoom})`);
        }
    }

    /**
     * Fit all rendered tables comfortably inside the visible canvas width and height.
     */
    fitToView() {
        if (!this.viewport || !this.canvas) {
            return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const w = rect.width || 640;
        const h = rect.height || 340;
        let box;
        try {
            box = this.viewport.getBBox();
        } catch (e) {
            return;
        }
        if (!box || box.width <= 0 || box.height <= 0) {
            return;
        }
        const pad = 24;
        const scale = Math.min(1.1, Math.max(MIN_ZOOM, Math.min((w - pad * 2) / box.width, (h - pad * 2) / box.height)));
        this.zoom = scale;
        this.panX = Math.round((w - box.width * scale) / 2 - box.x * scale);
        this.panY = Math.round((h - box.height * scale) / 2 - box.y * scale);
        this.applyTransform();
    }

    /**
     * Wire canvas background pan, wheel zoom and 2-finger touch pinch zoom.
     */
    wireCanvasPanZoom() {
        let panning = false;
        let startX = 0;
        let startY = 0;
        let origPanX = 0;
        let origPanY = 0;

        this.canvas.addEventListener('pointerdown', (e) => {
            this.activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
            if (this.activePointers.size === 2) {
                const pts = [...this.activePointers.values()];
                this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                panning = false;
                return;
            }
            if (e.target.closest('.tiny_codelab-er-table')) {
                return;
            }
            panning = true;
            startX = e.clientX;
            startY = e.clientY;
            origPanX = this.panX;
            origPanY = this.panY;
            this.canvas.setPointerCapture?.(e.pointerId);
        });

        this.canvas.addEventListener('pointermove', (e) => {
            if (this.drag && this.drag.pointerId === e.pointerId) {
                // Table drag: the canvas holds the pointer capture, because render() replaces the table elements.
                const d = this.drag;
                this.positions[d.low] = {
                    x: Math.round(d.origX + (e.clientX - d.startX) / this.zoom),
                    y: Math.round(d.origY + (e.clientY - d.startY) / this.zoom),
                };
                d.moved = true;
                if (!this.dragFrame) {
                    this.dragFrame = requestAnimationFrame(() => {
                        this.dragFrame = null;
                        this.render();
                    });
                }
                return;
            }
            if (this.activePointers.has(e.pointerId)) {
                this.activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
            }
            if (this.activePointers.size === 2 && this.pinchDist > 0) {
                const pts = [...this.activePointers.values()];
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (dist > 0) {
                    this.setZoom(this.zoom * (dist / this.pinchDist));
                    this.pinchDist = dist;
                }
                return;
            }
            if (!panning) {
                return;
            }
            this.panX = origPanX + (e.clientX - startX);
            this.panY = origPanY + (e.clientY - startY);
            this.applyTransform();
        });

        const endPointer = (e) => {
            if (this.drag && this.drag.pointerId === e.pointerId) {
                const moved = this.drag.moved;
                this.drag = null;
                if (moved) {
                    this.notifyLayout();
                }
                return;
            }
            this.activePointers.delete(e.pointerId);
            if (this.activePointers.size < 2) {
                this.pinchDist = 0;
            }
            panning = false;
        };
        this.canvas.addEventListener('pointerup', endPointer);
        this.canvas.addEventListener('pointercancel', endPointer);

        this.canvas.addEventListener('wheel', (e) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                this.setZoom(this.zoom * (e.deltaY < 0 ? 1.12 : 0.9));
            }
        }, {passive: false});
    }

    /**
     * Re-parse SQL and setup, update query highlights and linter, and re-render the SVG.
     *
     * @param {string} sql
     * @param {string} [setup='']
     */
    update(sql, setup = '') {
        const parsed = parseDdl(sql, {setup, lockSetup: this.lockSetup});
        if (this.syntaxEl) {
            this.syntaxEl.textContent = this.syntaxText;
            this.syntaxEl.hidden = !parsed.hasSyntaxError;
        }
        if (!parsed.hasSyntaxError || !this.model.tables.length) {
            this.model = parsed;
        }
        this.queryHighlight = extractQueryJoins(sql, this.model.tables);
        this.lintWarnings = lintSchema(this.model);
        const added = this.ensurePositions();
        this.renderLintBar();
        this.renderRoutines();
        this.render();
        if (!this.hasFitted && this.model.tables.length) {
            this.hasFitted = true;
            requestAnimationFrame(() => this.fitToView());
        } else if (added.length && !added.every((low) => this.isTableVisible(low))) {
            // A new table (+ Table, + Relation N:M or typed CREATE TABLE) outside the visible part: show all again.
            requestAnimationFrame(() => this.fitToView());
        }
    }

    /**
     * Assign auto-layout coordinates to any table not yet positioned, moving it down below any table it would cover.
     *
     * @returns {string[]} lower-case names of the tables placed now
     */
    ensurePositions() {
        const auto = computeAutoLayout(this.model.tables);
        const cards = [...this.model.tables, ...this.viewCards()];
        // Views start right of the tables they read.
        const right = Math.max(24, ...Object.values(auto).map((p) => p.x + TABLE_W + PAD_X));
        const heightOf = new Map(cards.map((t) => [t.name.toLowerCase(), tableHeight(t)]));
        const placed = cards.map((t) => t.name.toLowerCase()).filter((low) => this.positions[low]);
        const added = [];
        for (const t of cards) {
            const low = t.name.toLowerCase();
            if (this.positions[low]) {
                continue;
            }
            const pos = {...(auto[low] || {x: t.isView ? right : 24, y: 24})};
            const h = heightOf.get(low);
            for (let guard = 0; guard < 200; guard++) {
                const hit = placed.find((other) => {
                    const o = this.positions[other];
                    return pos.x < o.x + TABLE_W + PAD_X / 2 && o.x < pos.x + TABLE_W + PAD_X / 2 &&
                        pos.y < o.y + heightOf.get(other) + PAD_Y / 2 && o.y < pos.y + h + PAD_Y / 2;
                });
                if (!hit) {
                    break;
                }
                pos.y = this.positions[hit].y + heightOf.get(hit) + PAD_Y;
            }
            this.positions[low] = pos;
            placed.push(low);
            added.push(low);
        }
        return added;
    }

    /**
     * The views of the model as cards like tables: their columns, the tables they read, read-only.
     *
     * @returns {Array<Object>}
     */
    viewCards() {
        return (this.model.views || []).map((v) => ({
            name: v.name,
            isView: true,
            locked: true,
            viewTables: v.tables || [],
            columns: (v.columns || []).map((name) => ({name, type: '', pk: false, fk: false, notNull: false, unique: false})),
            primaryKey: [],
            foreignKeys: [],
            uniqueKeys: [],
            rows: [],
            warnings: [],
        }));
    }

    /**
     * Whether a table lies wholly inside the visible canvas at the current pan and zoom.
     *
     * @param {string} low lower-case table name
     * @returns {boolean}
     */
    isTableVisible(low) {
        const pos = this.positions[low];
        const table = this.model.tables.find((t) => t.name.toLowerCase() === low);
        if (!pos || !table || !this.canvas) {
            return true;
        }
        const rect = this.canvas.getBoundingClientRect();
        const left = pos.x * this.zoom + this.panX;
        const top = pos.y * this.zoom + this.panY;
        return left >= 0 && top >= 0 && left + TABLE_W * this.zoom <= rect.width &&
            top + tableHeight(table) * this.zoom <= rect.height;
    }

    /**
     * Notify listener of layout coordinate updates.
     */
    notifyLayout() {
        if (this.onLayoutChange) {
            this.onLayoutChange({...this.positions});
        }
    }

    /**
     * Update the schema linter badge and collapsible warning list.
     */
    renderLintBar() {
        if (!this.lintBtn || !this.lintList) {
            return;
        }
        if (!this.lintWarnings.length) {
            this.lintBtn.hidden = true;
            this.lintList.hidden = true;
            return;
        }
        this.lintBtn.hidden = false;
        this.lintBtn.textContent = this.strings.erlintcount.replace('{$a}', String(this.lintWarnings.length));
        this.lintList.replaceChildren();
        const ul = document.createElement('ul');
        ul.className = 'mb-0 ps-3 small';
        this.lintWarnings.forEach((w) => {
            const li = document.createElement('li');
            li.textContent = formatLintWarning(w, this.strings);
            ul.append(li);
        });
        this.lintList.append(ul);
    }

    /**
     * List the procedures and functions of the code under the canvas (they have no place in the diagram).
     */
    renderRoutines() {
        const el = this.root?.querySelector('[data-region="routines"]');
        if (!el) {
            return;
        }
        const names = (this.model.routines || []).map((r) => `${r.kind.toUpperCase()} ${r.name}`);
        el.hidden = !names.length;
        el.textContent = names.length ? (this.strings.erroutines || '{$a}').replace('{$a}', names.join(', ')) : '';
    }

    /**
     * Render the SVG canvas in the selected notation.
     */
    render() {
        if (!this.canvas) {
            return;
        }
        const tables = this.model.tables;
        if (!tables.length) {
            this.canvas.replaceChildren();
            this.canvas.hidden = true;
            this.emptyEl.hidden = false;
            return;
        }
        this.canvas.hidden = false;
        this.emptyEl.hidden = true;

        const svg = svgEl('svg', {'class': 'tiny_codelab-er-svg', width: '100%', height: '100%'});
        const viewport = svgEl('g', {'class': 'tiny_codelab-er-viewport'});
        svg.append(viewport);

        if (this.notation === 'chen') {
            this.renderChen(viewport, tables);
        } else {
            this.renderCrowsFoot(viewport, tables);
        }

        this.canvas.replaceChildren(svg);
        this.svg = svg;
        this.viewport = viewport;
        this.applyTransform();
    }

    /**
     * Render Crow's Foot relational diagram into viewport.
     *
     * @param {SVGGElement} viewport
     * @param {Array<Object>} tables
     */
    renderCrowsFoot(viewport, tables) {
        const edgesLayer = svgEl('g', {'class': 'tiny_codelab-er-edges'});
        const nodesLayer = svgEl('g', {'class': 'tiny_codelab-er-nodes'});
        viewport.append(edgesLayer, nodesLayer);

        const byName = new Map();
        tables.forEach((t) => byName.set(t.name.toLowerCase(), t));

        // Draw FK edges first so they sit behind table cards.
        for (const table of tables) {
            for (const fk of (table.foreignKeys || [])) {
                const ref = byName.get((fk.refTable || '').toLowerCase());
                if (ref) {
                    this.drawCrowsFootEdge(edgesLayer, table, ref, fk);
                }
            }
        }

        // Draw table cards.
        for (const table of tables) {
            this.drawTableCard(nodesLayer, table);
        }

        // Views: dashed cards with dashed lines to the tables they read.
        for (const view of this.viewCards()) {
            const vPos = this.positions[view.name.toLowerCase()] || {x: 0, y: 0};
            for (const name of view.viewTables) {
                const base = byName.get(name.toLowerCase());
                const bPos = base ? this.positions[base.name.toLowerCase()] : null;
                if (!bPos) {
                    continue;
                }
                const toRight = bPos.x + TABLE_W <= vPos.x;
                edgesLayer.append(svgEl('line', {
                    x1: toRight ? bPos.x + TABLE_W : bPos.x, y1: bPos.y + HEAD_H / 2,
                    x2: toRight ? vPos.x : vPos.x + TABLE_W, y2: vPos.y + HEAD_H / 2,
                    'class': 'tiny_codelab-er-viewedge',
                }));
            }
            this.drawTableCard(nodesLayer, view);
        }
    }

    /**
     * Draw a single Crow's Foot relationship edge between child table (fk) and parent table (ref).
     *
     * @param {SVGGElement} layer
     * @param {Object} child
     * @param {Object} parent
     * @param {Object} fk
     */
    drawCrowsFootEdge(layer, child, parent, fk) {
        const cPos = this.positions[child.name.toLowerCase()] || {x: 0, y: 0};
        const pPos = this.positions[parent.name.toLowerCase()] || {x: 0, y: 0};
        const cColIdx = Math.max(0, child.columns.findIndex((c) => c.name.toLowerCase() === (fk.columns[0] || '').toLowerCase()));
        const pColIdx = Math.max(0, parent.columns.findIndex(
            (c) => c.name.toLowerCase() === (fk.refColumns[0] || '').toLowerCase()
        ));

        const cy = cPos.y + HEAD_H + cColIdx * ROW_H + ROW_H / 2;
        const py = pPos.y + HEAD_H + pColIdx * ROW_H + ROW_H / 2;
        const childRightOfParent = cPos.x >= pPos.x + TABLE_W * 0.5;
        const cx = childRightOfParent ? cPos.x : cPos.x + TABLE_W;
        const px = childRightOfParent ? pPos.x + TABLE_W : pPos.x;
        const cDir = childRightOfParent ? -1 : 1;
        const pDir = childRightOfParent ? 1 : -1;

        const isHighlighted = this.queryHighlight.joins.some((j) => (
            (j.leftTable === child.name.toLowerCase() && j.rightTable === parent.name.toLowerCase()) ||
            (j.rightTable === child.name.toLowerCase() && j.leftTable === parent.name.toLowerCase())
        ));

        const g = svgEl('g', {'class': `tiny_codelab-er-edge${isHighlighted ? ' is-highlighted' : ''}`});
        const title = svgEl('title');
        const actionNote = [fk.onDelete ? `ON DELETE ${fk.onDelete}` : '', fk.onUpdate ? `ON UPDATE ${fk.onUpdate}` : '']
            .filter(Boolean).join(' ');
        title.textContent = `${child.name}.${fk.columns.join(',')} -> ${parent.name}.${fk.refColumns.join(',')}` +
            (actionNote ? ` (${actionNote})` : '');
        g.append(title);

        let d;
        if (child.name.toLowerCase() === parent.name.toLowerCase()) {
            const loopX = cPos.x + TABLE_W + 34;
            d = `M ${cPos.x + TABLE_W} ${cy} C ${loopX} ${cy}, ${loopX} ${py}, ${pPos.x + TABLE_W} ${py}`;
        } else {
            const dx = Math.max(36, Math.abs(cx - px) * 0.45);
            d = `M ${px} ${py} C ${px + pDir * dx} ${py}, ${cx + cDir * dx} ${cy}, ${cx} ${cy}`;
        }
        g.append(svgEl('path', {d, 'class': 'tiny_codelab-er-edge-path', fill: 'none'}));

        // Parent (1) end bar.
        const barX = px + pDir * 10;
        g.append(svgEl('line', {x1: barX, y1: py - 7, x2: barX, y2: py + 7, 'class': 'tiny_codelab-er-marker'}));

        // Child end: crow's foot for 1:N / 0..N, or double bar for 1:1.
        const card = relationCardinality(child, fk);
        const endX = cx + cDir * 12;
        if (card === '1:1') {
            g.append(svgEl('line', {x1: endX, y1: cy - 7, x2: endX, y2: cy + 7, 'class': 'tiny_codelab-er-marker'}));
        } else {
            g.append(svgEl('line', {x1: endX, y1: cy, x2: cx, y2: cy - 7, 'class': 'tiny_codelab-er-marker'}));
            g.append(svgEl('line', {x1: endX, y1: cy, x2: cx, y2: cy + 7, 'class': 'tiny_codelab-er-marker'}));
            if (card === '0..N') {
                g.append(svgEl('circle', {cx: cx + cDir * 16, cy, r: 4, 'class': 'tiny_codelab-er-marker-hollow'}));
            } else {
                const bx = cx + cDir * 14;
                g.append(svgEl('line', {x1: bx, y1: cy - 6, x2: bx, y2: cy + 6, 'class': 'tiny_codelab-er-marker'}));
            }
        }
        layer.append(g);
    }

    /**
     * Draw a single table card in Crow's Foot notation.
     *
     * @param {SVGGElement} layer
     * @param {Object} table
     */
    drawTableCard(layer, table) {
        const low = table.name.toLowerCase();
        const pos = this.positions[low] || {x: 24, y: 24};
        const h = tableHeight(table);
        const highlighted = this.queryHighlight.tables.has(low);
        const tableWarns = this.lintWarnings.filter((w) => w.table.toLowerCase() === low);

        const g = svgEl('g', {
            'class': `tiny_codelab-er-table${table.locked ? ' is-locked' : ''}${table.isView ? ' is-view' : ''}` +
                `${highlighted ? ' is-highlighted' : ''}`,
            transform: `translate(${pos.x}, ${pos.y})`,
            tabindex: '0',
            role: 'group',
            'aria-label': tableAriaLabel(table, this.strings),
            'data-table': table.name,
        });

        g.append(svgEl('rect', {x: 0, y: 0, width: TABLE_W, height: h, rx: 6, ry: 6, 'class': 'tiny_codelab-er-box'}));
        g.append(svgEl('path', {
            d: `M 0 6 Q 0 0 6 0 L ${TABLE_W - 6} 0 Q ${TABLE_W} 0 ${TABLE_W} 6 L ${TABLE_W} ${HEAD_H} L 0 ${HEAD_H} Z`,
            'class': 'tiny_codelab-er-head',
        }));

        const title = svgEl('text', {x: 10, y: 20, 'class': 'tiny_codelab-er-title'});
        if (table.isView) {
            title.textContent = this.strings.erview.replace('{$a}', table.name);
        } else {
            title.textContent = table.locked ? `[L] ${table.name}` : table.name;
        }
        g.append(title);

        let rightX = TABLE_W - 10;
        // Triggers of the table: a badge with their list as its title.
        const triggers = (this.model.triggers || []).filter((t) => t.table.toLowerCase() === low);
        if (triggers.length) {
            const trg = svgEl('text', {x: rightX, y: 19, 'text-anchor': 'end', 'class': 'tiny_codelab-er-trigger'});
            trg.textContent = 'TRG';
            const tip = svgEl('title');
            tip.textContent = triggers.map((t) => `${t.timing} ${t.event}: ${t.name}`).join('\n');
            trg.append(tip);
            g.append(trg);
            rightX -= 30;
        }
        if (tableWarns.length) {
            const warnText = tableWarns.map((w) => formatLintWarning(w, this.strings)).join('\n');
            const warnG = svgEl('g', {
                'class': 'tiny_codelab-er-warn-badge',
                'data-action': 'show-lint',
                role: 'button',
                tabindex: '0',
                'aria-label': warnText,
            });
            const wt = svgEl('title');
            wt.textContent = warnText;
            warnG.append(wt);
            // Click or Enter/Space: open the list of warnings under the toolbar.
            const showLint = (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (this.lintList) {
                    this.lintList.hidden = false;
                    this.lintList.scrollIntoView?.({block: 'nearest'});
                }
            };
            warnG.addEventListener('click', showLint);
            warnG.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    showLint(e);
                }
            });
            warnG.append(svgEl('circle', {cx: rightX - 6, cy: 15, r: 8, 'class': 'tiny_codelab-er-warn-circle'}));
            const excl = svgEl('text', {x: rightX - 6, y: 19, 'text-anchor': 'middle', 'class': 'tiny_codelab-er-warn-text'});
            excl.textContent = '!';
            warnG.append(excl);
            g.append(warnG);
            rightX -= 22;
        }

        if (this.editable && !table.locked) {
            // Edit button in header.
            const editBtn = svgEl('text', {
                x: rightX, y: 19, 'text-anchor': 'end', 'class': 'tiny_codelab-er-action',
                'data-action': 'edit-table',
            });
            editBtn.textContent = this.strings.erbtnedit;
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleEditTable(table);
            });
            g.append(editBtn);
            rightX -= 32;

            // Sample Data button in header.
            const dataBtn = svgEl('text', {
                x: rightX, y: 19, 'text-anchor': 'end', 'class': 'tiny_codelab-er-action',
                'data-action': 'edit-data',
            });
            dataBtn.textContent = this.strings.erbtndata;
            dataBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleEditData(table);
            });
            g.append(dataBtn);
        }

        table.columns.forEach((col, idx) => {
            const y = HEAD_H + idx * ROW_H;
            const colHit = this.queryHighlight.columns.has(`${low}.${col.name.toLowerCase()}`);
            if (colHit) {
                g.append(svgEl('rect', {
                    x: 1, y: y + 1, width: TABLE_W - 2, height: ROW_H - 1, 'class': 'tiny_codelab-er-col-hl',
                }));
            }
            const badges = [col.pk ? 'PK' : '', col.fk ? 'FK' : '', col.unique && !col.pk ? 'UQ' : ''].filter(Boolean).join(' ');
            const nameX = badges ? 40 : 10;
            if (badges) {
                const badgeEl = svgEl('text', {
                    x: 8, y: y + 16,
                    'class': `tiny_codelab-er-badge${col.pk ? ' is-pk' : ' is-fk'}`,
                });
                badgeEl.textContent = badges;
                g.append(badgeEl);
            }
            const nameEl = svgEl('text', {x: nameX, y: y + 16, 'class': 'tiny_codelab-er-colname'});
            nameEl.textContent = col.notNull && !col.pk ? `${col.name}*` : col.name;
            g.append(nameEl);

            const typeEl = svgEl('text', {x: TABLE_W - 10, y: y + 16, 'text-anchor': 'end', 'class': 'tiny_codelab-er-coltype'});
            typeEl.textContent = col.type;
            g.append(typeEl);
        });

        this.wireTableInteraction(g, table);
        layer.append(g);
    }

    /**
     * Wire drag-and-drop and keyboard navigation (Arrows to move, Enter to edit) on a table SVG group.
     *
     * @param {SVGGElement} g
     * @param {Object} table
     */
    wireTableInteraction(g, table) {
        const low = table.name.toLowerCase();

        // The drag itself runs on the canvas (wireCanvasPanZoom): render() replaces this element while it moves.
        g.addEventListener('pointerdown', (e) => {
            if (e.target.closest('[data-action]') || e.button > 0) {
                return;
            }
            e.stopPropagation();
            const cur = this.positions[low] || {x: 0, y: 0};
            this.drag = {low, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, origX: cur.x, origY: cur.y,
                moved: false};
            this.canvas.setPointerCapture?.(e.pointerId);
        });

        g.addEventListener('dblclick', () => {
            if (this.editable && !table.locked) {
                this.handleEditTable(table);
            }
        });

        g.addEventListener('keydown', (e) => {
            const cur = this.positions[low] || {x: 0, y: 0};
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                this.positions[low] = {x: cur.x - KEY_STEP, y: cur.y};
                this.notifyLayout();
                this.render();
                this.svg?.querySelector(`[data-table="${table.name}"]`)?.focus();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                this.positions[low] = {x: cur.x + KEY_STEP, y: cur.y};
                this.notifyLayout();
                this.render();
                this.svg?.querySelector(`[data-table="${table.name}"]`)?.focus();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.positions[low] = {x: cur.x, y: cur.y - KEY_STEP};
                this.notifyLayout();
                this.render();
                this.svg?.querySelector(`[data-table="${table.name}"]`)?.focus();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.positions[low] = {x: cur.x, y: cur.y + KEY_STEP};
                this.notifyLayout();
                this.render();
                this.svg?.querySelector(`[data-table="${table.name}"]`)?.focus();
            } else if (e.key === 'Enter' && this.editable && !table.locked) {
                e.preventDefault();
                this.handleEditTable(table);
            }
        });
    }

    /**
     * Render conceptual Chen notation (rectangles for entities, ellipses for attributes, diamonds for relationships).
     *
     * @param {SVGGElement} viewport
     * @param {Array<Object>} tables
     */
    renderChen(viewport, tables) {
        const edgesLayer = svgEl('g', {'class': 'tiny_codelab-er-edges'});
        const nodesLayer = svgEl('g', {'class': 'tiny_codelab-er-nodes'});
        viewport.append(edgesLayer, nodesLayer);

        const centers = new Map();
        const spacingX = 340;
        const spacingY = 260;
        const cols = Math.max(1, Math.ceil(Math.sqrt(tables.length)));

        tables.forEach((table, idx) => {
            const cx = 180 + (idx % cols) * spacingX;
            const cy = 140 + Math.floor(idx / cols) * spacingY;
            centers.set(table.name.toLowerCase(), {x: cx, y: cy});

            // Attributes as ellipses around entity.
            const attrCount = table.columns.length;
            table.columns.forEach((col, i) => {
                const angle = (2 * Math.PI * i) / Math.max(1, attrCount) - Math.PI / 2;
                const ax = cx + Math.cos(angle) * 112;
                const ay = cy + Math.sin(angle) * 76;
                edgesLayer.append(svgEl('line', {x1: cx, y1: cy, x2: ax, y2: ay, 'class': 'tiny_codelab-er-edge-path'}));
                nodesLayer.append(svgEl('ellipse', {
                    cx: ax, cy: ay, rx: 44, ry: 14, 'class': 'tiny_codelab-er-chen-attr',
                }));
                const txt = svgEl('text', {
                    x: ax, y: ay + 4, 'text-anchor': 'middle',
                    'class': `tiny_codelab-er-chen-text${col.pk ? ' is-pk' : ''}`,
                });
                txt.textContent = col.name;
                nodesLayer.append(txt);
            });

            // Entity rectangle.
            const g = svgEl('g', {
                'class': 'tiny_codelab-er-table',
                tabindex: '0',
                role: 'group',
                'aria-label': tableAriaLabel(table, this.strings),
            });
            g.append(svgEl('rect', {
                x: cx - 54, y: cy - 20, width: 108, height: 40, rx: 3, 'class': 'tiny_codelab-er-chen-entity',
            }));
            const label = svgEl('text', {x: cx, y: cy + 5, 'text-anchor': 'middle', 'class': 'tiny_codelab-er-title'});
            label.textContent = table.name;
            g.append(label);
            nodesLayer.append(g);
        });

        // Relationships as diamonds between entity centers.
        tables.forEach((table) => {
            const c = centers.get(table.name.toLowerCase());
            (table.foreignKeys || []).forEach((fk) => {
                const p = centers.get((fk.refTable || '').toLowerCase());
                if (!c || !p || c === p) {
                    return;
                }
                const mx = (c.x + p.x) / 2;
                const my = (c.y + p.y) / 2;
                edgesLayer.append(svgEl('line', {x1: c.x, y1: c.y, x2: p.x, y2: p.y, 'class': 'tiny_codelab-er-edge-path'}));
                nodesLayer.append(svgEl('polygon', {
                    points: `${mx},${my - 18} ${mx + 32},${my} ${mx},${my + 18} ${mx - 32},${my}`,
                    'class': 'tiny_codelab-er-chen-rel',
                }));
                const card = relationCardinality(table, fk);
                const cLabel = svgEl('text', {x: mx, y: my + 4, 'text-anchor': 'middle', 'class': 'tiny_codelab-er-chen-text'});
                cLabel.textContent = card;
                nodesLayer.append(cLabel);
            });
        });
    }

    /**
     * Open Add Table modal and emit surgical SQL creation.
     */
    handleAddTable() {
        openTableModal({
            table: null,
            strings: this.strings,
            onSave: (newTable) => {
                const edit = applyTableCreate(this.getSql(), newTable);
                this.emitSqlEdit(edit);
            },
        });
    }

    /**
     * Open Edit Table modal and emit surgical SQL update or deletion.
     *
     * @param {Object} table
     */
    handleEditTable(table) {
        const originalName = table.name;
        openTableModal({
            table,
            strings: this.strings,
            onSave: (updated) => {
                const edit = applyTableUpdate(this.getSql(), originalName, updated);
                if (originalName.toLowerCase() !== updated.name.toLowerCase() && this.positions[originalName.toLowerCase()]) {
                    this.positions[updated.name.toLowerCase()] = this.positions[originalName.toLowerCase()];
                    delete this.positions[originalName.toLowerCase()];
                    this.notifyLayout();
                }
                this.emitSqlEdit(edit);
            },
            onDelete: () => {
                const edit = applyTableDelete(this.getSql(), originalName);
                delete this.positions[originalName.toLowerCase()];
                this.notifyLayout();
                this.emitSqlEdit(edit);
            },
        });
    }

    /**
     * Open Add Relationship modal and update FK or create N:M junction table.
     */
    handleAddRelation() {
        openRelationModal({
            tables: this.model.tables,
            strings: this.strings,
            onSave: (res) => {
                if (res.mode === 'nm') {
                    const edit = applyTableCreate(this.getSql(), res.junctionTable);
                    this.emitSqlEdit(edit);
                    return;
                }
                const tbl = this.model.tables.find((t) => t.name === res.fromTable && !t.locked);
                if (!tbl) {
                    return;
                }
                const updated = {
                    ...tbl,
                    columns: tbl.columns.map((c) => ({...c})),
                    primaryKey: [...tbl.primaryKey],
                    uniqueKeys: [...(tbl.uniqueKeys || [])],
                    foreignKeys: [...(tbl.foreignKeys || [])],
                };
                let col = updated.columns.find((c) => c.name.toLowerCase() === res.fkCol.toLowerCase());
                if (!col) {
                    col = {
                        name: res.fkCol,
                        type: res.fkType || 'INT',
                        pk: false,
                        fk: true,
                        notNull: true,
                        unique: res.cardinality === '1:1',
                        autoIncrement: false,
                        defaultValue: null,
                    };
                    updated.columns.push(col);
                } else if (res.cardinality === '1:1') {
                    col.unique = true;
                }
                updated.foreignKeys.push({
                    name: null,
                    columns: [col.name],
                    refTable: res.toTable,
                    refColumns: [res.toCol],
                    onDelete: res.onDelete,
                    onUpdate: res.onUpdate,
                });
                syncColumnKeyFlags(updated);
                const edit = applyTableUpdate(this.getSql(), tbl.name, updated);
                this.emitSqlEdit(edit);
            },
        });
    }

    /**
     * Open sample INSERT data modal for a mutable table.
     *
     * @param {Object} table
     */
    handleEditData(table) {
        openDataModal({
            table,
            tables: this.model.tables,
            strings: this.strings,
            onSave: (rows) => {
                const nextSql = replaceTableInserts(this.getSql(), table, rows);
                this.emitSqlEdit({sql: nextSql, range: null, replacement: nextSql});
            },
        });
    }

    /**
     * Import a CSV file as a new table with its rows: CREATE TABLE with the guessed types, then INSERT INTO.
     *
     * @param {HTMLInputElement} input
     */
    async handleImportCsv(input) {
        const file = input.files?.[0];
        input.value = '';
        if (!file) {
            return;
        }
        const made = csvToTable(file.name, await file.text());
        if (!made) {
            this.showMessage(this.strings.ercsvinvalid);
            return;
        }
        // Another name when a table with this name is there already.
        let name = made.table.name;
        const taken = new Set(this.model.tables.map((t) => t.name.toLowerCase()));
        for (let k = 2; taken.has(name.toLowerCase()); k++) {
            name = `${made.table.name}_${k}`;
        }
        const table = {...made.table, name};
        const created = applyTableCreate(this.getSql(), table);
        const sql = replaceTableInserts(created.sql, table, made.rows);
        this.emitSqlEdit({sql, range: null, replacement: sql});
    }

    /**
     * Show a short message in the status area of the toolbar.
     *
     * @param {string} text
     */
    showMessage(text) {
        if (this.syntaxEl) {
            this.syntaxEl.textContent = text;
            this.syntaxEl.hidden = false;
        }
    }

    /**
     * Emit SQL edit to host callback and immediately refresh diagram.
     *
     * @param {{sql: string, range: ?Object, replacement: string}} edit
     */
    emitSqlEdit(edit) {
        if (this.onSqlEdit) {
            this.onSqlEdit(edit);
        }
        this.update(edit.sql, this.getSetup());
    }

    /**
     * Build a standalone SVG string with embedded minimal styles for export.
     *
     * @returns {string}
     */
    buildStandaloneSvg() {
        if (!this.viewport) {
            return '';
        }
        const box = this.viewport.getBBox();
        const pad = 24;
        const x = Math.floor(box.x - pad);
        const y = Math.floor(box.y - pad);
        const w = Math.ceil(box.width + pad * 2);
        const h = Math.ceil(box.height + pad * 2);
        const clone = this.viewport.cloneNode(true);
        clone.removeAttribute('transform');

        const style = [
            '.tiny_codelab-er-box{fill:#ffffff;stroke:#94a3b8;stroke-width:1.5}',
            '.tiny_codelab-er-head{fill:#1e293b}',
            '.tiny_codelab-er-title{fill:#ffffff;font:700 13px sans-serif}',
            '.tiny_codelab-er-colname{fill:#0f172a;font:500 12px monospace}',
            '.tiny_codelab-er-coltype{fill:#64748b;font:11px monospace}',
            '.tiny_codelab-er-badge{font:700 10px monospace}.is-pk{fill:#b45309}.is-fk{fill:#1d4ed8}',
            '.tiny_codelab-er-edge-path,.tiny_codelab-er-marker{stroke:#475569;stroke-width:1.6;fill:none}',
            '.tiny_codelab-er-marker-hollow{stroke:#475569;stroke-width:1.6;fill:#ffffff}',
            '.tiny_codelab-er-action{display:none}',
            '.tiny_codelab-er-chen-entity{fill:#1e293b;stroke:#0f172a;stroke-width:1.5}',
            '.tiny_codelab-er-chen-attr{fill:#f8fafc;stroke:#64748b;stroke-width:1.2}',
            '.tiny_codelab-er-chen-rel{fill:#fef3c7;stroke:#b45309;stroke-width:1.4}',
            '.tiny_codelab-er-chen-text{fill:#0f172a;font:11px sans-serif}.is-pk{text-decoration:underline;font-weight:700}',
        ].join('');

        return `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">` +
            `<style>${style}</style><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff"/>` +
            `${clone.outerHTML}</svg>`;
    }

    /**
     * Download the ER diagram as an SVG file.
     */
    exportSvg() {
        const text = this.buildStandaloneSvg();
        if (text) {
            downloadBlob(new Blob([text], {type: 'image/svg+xml;charset=utf-8'}), 'er-diagram.svg');
        }
    }

    /**
     * Download the ER diagram as a 2x PNG image.
     */
    exportPng() {
        const text = this.buildStandaloneSvg();
        if (!text) {
            return;
        }
        const img = new Image();
        const url = URL.createObjectURL(new Blob([text], {type: 'image/svg+xml;charset=utf-8'}));
        img.onload = () => {
            const scale = 2;
            const canvas = document.createElement('canvas');
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            canvas.toBlob((blob) => {
                if (blob) {
                    downloadBlob(blob, 'er-diagram.png');
                }
            }, 'image/png');
        };
        img.src = url;
    }
}
