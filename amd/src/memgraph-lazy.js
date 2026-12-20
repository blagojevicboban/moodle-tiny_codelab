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
 * Binary trees and graphs in the memory view (tiny_codelab/memview), found on its model, so C, C++ and Python work
 * the same way: a reference is {v: text}, {r: id} or {node}; a heap object is {t, k, n, items}.
 *
 * A binary tree is made of objects of one type with the fields left and right (also l and r, lchild and rchild), each a
 * reference to another such object or null (None, NULL, nullptr). Its roots are the objects no other one points to;
 * a cycle or a shared child means it is no tree. A graph is a variable named adj, graph, g or edges whose value is an
 * adjacency list (a list of lists of indexes, or of pairs index and weight; a dict of lists of its keys), or a square
 * list of lists of numbers named adj, graph, g, m or w (an adjacency matrix: 0 and INF are no edge).
 *
 * @module     tiny_codelab/memgraph-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Most nodes drawn as a tree or a graph; above it the usual view stays. */
export const MAX_NODES = 60;

/** Field names of the children of a binary tree node (lower case). */
const LEFT = ['left', 'l', 'lchild', 'leftchild', 'left_child', 'lft'];
const RIGHT = ['right', 'r', 'rchild', 'rightchild', 'right_child', 'rgt'];

/** Field names of the value of a node, in this order (lower case). */
const VALUE = ['val', 'value', 'key', 'data', 'item', 'info', 'v', 'x'];

/** Texts of a null child. */
const NULLS = new Set(['none', 'null', 'nullptr', '0x0', 'nil']);

/** Names of a variable that is an adjacency list, and of one that may be an adjacency matrix. */
const LIST_NAME = /^(adj\w*|graph|g|edges|neighbou?rs|nbrs)$/i;
const MATRIX_NAME = /^(adj\w*|graph|g|m|w|matrix)$/i;

/** Names of integer variables shown at their node (the current node and the ends of an edge). */
const NODE_VARS = /^(u|v|cur|curr|current|node|start|src|source|s|target|dst|t|nxt|next|nb|neighbou?r|to|from)$/i;

/** Names of a list or set of the visited nodes, and of a list of distances. */
const VISITED_NAME = /^(visited|seen|used|vis|marked|done|closed|explored)$/i;
const DIST_NAME = /^(dist|distance|distances|d|depth|level)$/i;

/** Values of a matrix that are no edge: very large numbers and infinity. */
const INF_LIMIT = 1e9;

/**
 * The text of a plain reference, '' for an object.
 *
 * @param {Object} ref
 * @returns {string}
 */
const text = (ref) => (ref && 'v' in ref ? String(ref.v).trim() : '');

/**
 * Whether a reference is a null child.
 *
 * @param {Object} ref
 * @returns {boolean}
 */
const isNull = (ref) => !!ref && 'v' in ref && NULLS.has(text(ref).toLowerCase());

/**
 * A short label: at most 10 characters.
 *
 * @param {string} label
 * @returns {string}
 */
export const shortLabel = (label) => (label.length > 10 ? `${label.slice(0, 9)}…` : label);

/**
 * The children and the value of a node of a binary tree, or null when the object has no left and right fields.
 *
 * @param {?Object} node a heap object
 * @returns {?{left: Object, right: Object, value: ?Object, fields: Array}}
 */
export const treeFields = (node) => {
    if (!node || node.k !== 'object' || !Array.isArray(node.items)) {
        return null;
    }
    const named = node.items.map((item) => [text(item[0]).toLowerCase(), item[1]]);
    const left = named.find(([name]) => LEFT.includes(name));
    const right = named.find(([name]) => RIGHT.includes(name));
    if (!left || !right) {
        return null;
    }
    const others = named.filter(([name]) => !LEFT.includes(name) && !RIGHT.includes(name) && name !== 'parent');
    const value = VALUE.map((want) => others.find(([name]) => name === want)).find(Boolean) || others[0];
    return {left: left[1], right: right[1], value: value ? value[1] : null, fields: node.items};
};

/**
 * The binary trees among the objects of a stop, by the id of their root (two nodes or more).
 *
 * Each tree has its nodes in order (x: the place in an in-order walk, so a left subtree is always on the left of its
 * parent and nothing overlaps; depth: the level), its edges and the places of its null children.
 *
 * @param {Object<string, Object>} all heap objects by id
 * @param {string[]} order the ids in the order they are reached
 * @returns {Object<string, {nodes: Array<{id: string, x: number, depth: number, label: string, title: string}>,
 *     edges: Array<{from: string, to: string}>, nulls: Array<{from: string, x: number, depth: number}>,
 *     width: number, depth: number}>}
 */
export const findTrees = (all, order) => {
    const shape = {};
    order.forEach((id) => {
        const fields = treeFields(all[id]);
        if (fields) {
            shape[id] = fields;
        }
    });
    const childOk = (id, ref) => isNull(ref) || (!!ref && 'r' in ref && !!shape[ref.r] && all[ref.r].t === all[id].t);
    const ok = new Set(Object.keys(shape).filter((id) => childOk(id, shape[id].left) && childOk(id, shape[id].right)));
    const children = (id) => [shape[id].left, shape[id].right].map((ref) => ('r' in ref && ok.has(ref.r) ? ref.r : null));
    const pointedTo = new Set([...ok].flatMap(children).filter(Boolean));
    const trees = {};
    order.filter((id) => ok.has(id) && !pointedTo.has(id)).forEach((root) => {
        const tree = layoutTree(root, all, children);
        if (tree && tree.nodes.length >= 2 && tree.nodes.length <= MAX_NODES) {
            trees[root] = tree;
        }
    });
    return trees;
};

/**
 * The value of a node as a label and all its fields as a title.
 *
 * @param {Object} node a heap object
 * @param {Object<string, Object>} all
 * @returns {{label: string, title: string}}
 */
const nodeText = (node, all) => {
    const fields = treeFields(node);
    const show = (ref) => {
        if (!ref) {
            return '';
        }
        return 'r' in ref ? (all[ref.r]?.t || '') : text(ref);
    };
    return {
        label: shortLabel(show(fields.value)),
        title: node.items.map((item) => `${text(item[0])} = ${'r' in item[1] ? (all[item[1].r]?.t || '') : text(item[1])}`)
            .join(', '),
    };
};

/**
 * Lay out one tree from its root, or null when a node is reached twice (a cycle or a shared child).
 *
 * @param {string} root
 * @param {Object<string, Object>} all
 * @param {function(string): Array<?string>} children left and right child ids (null: none)
 * @returns {?Object}
 */
const layoutTree = (root, all, children) => {
    const nodes = [];
    const edges = [];
    const nulls = [];
    const seen = new Set();
    let next = 0;
    let valid = true;
    let deepest = 0;
    const walk = (id, depth) => {
        if (!valid || seen.has(id) || seen.size >= MAX_NODES + 1) {
            valid = false;
            return;
        }
        seen.add(id);
        deepest = Math.max(deepest, depth);
        const [left, right] = children(id);
        const node = {id, x: 0, depth, ...nodeText(all[id], all)};
        if (left) {
            edges.push({from: id, to: left});
            walk(left, depth + 1);
        }
        node.x = next++;
        nodes.push(node);
        if (right) {
            edges.push({from: id, to: right});
            walk(right, depth + 1);
        }
        // A null child: a small dot between the node and its neighbour in the in-order walk (that one is higher up).
        if (!left) {
            nulls.push({from: id, x: node.x - 0.35, depth: depth + 0.7});
        }
        if (!right) {
            nulls.push({from: id, x: node.x + 0.35, depth: depth + 0.7});
        }
    };
    walk(root, 0);
    if (!valid) {
        return null;
    }
    return {nodes, edges, nulls, width: next, depth: deepest};
};

/**
 * Whether a text is a number of an adjacency matrix, and its value (Infinity for INF and very large numbers).
 *
 * @param {string} value
 * @returns {?number}
 */
const matrixNumber = (value) => {
    const t = value.trim().toLowerCase();
    if (/^(inf|infinity|float\('inf'\)|1e\d+)$/.test(t)) {
        return Infinity;
    }
    if (!/^-?\d+(\.\d+)?$/.test(t)) {
        return null;
    }
    const n = Number(t);
    return Math.abs(n) >= INF_LIMIT ? Infinity : n;
};

/**
 * The items of a list or tuple, each row followed to its object (Python) or taken in place (C, C++).
 *
 * @param {?Object} node
 * @param {Object<string, Object>} all
 * @returns {?Array<{id: ?string, node: Object}>}
 */
const rowsOf = (node, all) => {
    if (!node || !['list', 'tuple'].includes(node.k) || !node.items.length || node.n > node.items.length) {
        return null;
    }
    const rows = node.items.map((item) => {
        if (item && 'node' in item) {
            return {id: null, node: item.node};
        }
        return item && 'r' in item && all[item.r] ? {id: item.r, node: all[item.r]} : null;
    });
    return rows.every((row) => row && ['list', 'tuple', 'set'].includes(row.node.k)) ? rows : null;
};

/**
 * A neighbour of an adjacency list: an index (or a key), or a pair of it and a weight.
 *
 * @param {Object} item a reference
 * @param {Object<string, Object>} all
 * @returns {?{to: string, w: ?string}}
 */
const neighbour = (item, all) => {
    if (item && 'v' in item) {
        return {to: text(item), w: null};
    }
    const pair = item && ('node' in item ? item.node : all[item.r]);
    if (pair && ['list', 'tuple'].includes(pair.k) && pair.items.length === 2 && pair.items.every((p) => 'v' in p)) {
        return {to: text(pair.items[0]), w: text(pair.items[1])};
    }
    return null;
};

/**
 * Edges from rows of neighbours whose targets must all be known keys; null otherwise.
 *
 * @param {Array<Array<Object>>} lists the neighbours of each node
 * @param {string[]} keys the keys of the nodes in order
 * @param {Object<string, Object>} all
 * @returns {?Array<{from: number, to: number, w: ?string}>}
 */
const listEdges = (lists, keys, all) => {
    const index = new Map(keys.map((key, i) => [key, i]));
    const edges = [];
    for (let from = 0; from < lists.length; from++) {
        for (const item of lists[from]) {
            const n = neighbour(item, all);
            if (!n || !index.has(n.to)) {
                return null;
            }
            edges.push({from, to: index.get(n.to), w: n.w});
        }
    }
    return edges;
};

/**
 * The ids of the pairs (neighbour, weight) in rows of an adjacency list: drawn as the weights of the edges.
 *
 * @param {Array<Object>} lists
 * @returns {string[]}
 */
const pairIds = (lists) => lists.flatMap((list) => list.items.filter((item) => item && 'r' in item).map((item) => item.r));

/**
 * An adjacency list (a list of rows, or a dict of rows) as nodes and edges, or null.
 *
 * @param {Object} node
 * @param {Object<string, Object>} all
 * @returns {?{keys: string[], edges: Array, rowIds: string[], kind: string}}
 */
const adjacencyList = (node, all) => {
    if (node.k === 'dict') {
        const rows = node.items.map(([key, value]) => {
            const list = value && ('node' in value ? value.node : all[value.r]);
            return 'v' in key && list && ['list', 'tuple', 'set'].includes(list.k) ? {key: text(key), id: value.r ?? null, list}
                : null;
        });
        if (!rows.length || node.n > rows.length || rows.some((row) => !row)) {
            return null;
        }
        // Keys that only appear as neighbours are nodes too (a dict of the nodes with edges only).
        const keys = rows.map((row) => row.key);
        rows.forEach((row) => row.list.items.forEach((item) => {
            const n = neighbour(item, all);
            if (n && !keys.includes(n.to) && keys.length < MAX_NODES + 1) {
                keys.push(n.to);
            }
        }));
        const edges = listEdges(rows.map((row) => row.list.items), keys, all);
        return edges ? {keys, edges, rowIds: rows.map((row) => row.id), kind: 'dict', inner: pairIds(rows.map((row) => row.list))}
            : null;
    }
    const rows = rowsOf(node, all);
    if (!rows || rows.some((row) => row.node.n > row.node.items.length)) {
        return null;
    }
    const keys = rows.map((row, i) => String(i));
    const edges = listEdges(rows.map((row) => row.node.items), keys, all);
    return edges ? {keys, edges, rowIds: rows.map((row) => row.id), kind: 'list', inner: pairIds(rows.map((row) => row.node))}
        : null;
};

/**
 * An adjacency matrix (a square list of lists of numbers) as nodes and edges, or null. 0 and INF are no edge, the
 * diagonal is not read.
 *
 * @param {Object} node
 * @param {Object<string, Object>} all
 * @returns {?{keys: string[], edges: Array, rowIds: string[], kind: string, weights: boolean}}
 */
const adjacencyMatrix = (node, all) => {
    const rows = rowsOf(node, all);
    const size = rows?.length ?? 0;
    if (size < 2 || rows.some((row) => row.node.items.length !== size || !row.node.items.every((c) => 'v' in c))) {
        return null;
    }
    const values = rows.map((row) => row.node.items.map((cell) => matrixNumber(text(cell))));
    if (values.flat().some((v) => v === null)) {
        return null;
    }
    const edges = [];
    values.forEach((row, from) => row.forEach((v, to) => {
        if (from !== to && v !== 0 && v !== Infinity) {
            edges.push({from, to, w: String(v)});
        }
    }));
    const weights = edges.some((edge) => edge.w !== '1');
    if (!weights) {
        edges.forEach((edge) => {
            edge.w = null;
        });
    }
    return {keys: rows.map((row, i) => String(i)), edges, rowIds: rows.map((row) => row.id), kind: 'matrix', weights};
};

/**
 * Whether every edge has its reverse with the same weight (an undirected graph).
 *
 * @param {Array<{from: number, to: number, w: ?string}>} edges
 * @returns {boolean}
 */
export const symmetric = (edges) => {
    const set = new Set(edges.map((e) => `${e.from},${e.to},${e.w}`));
    return edges.every((e) => set.has(`${e.to},${e.from},${e.w}`));
};

/**
 * The marks of the nodes of a graph from the variables of a frame: integer variables named like a node (u, v, cur,
 * start) at their node, the visited nodes (a list of truth values or a set) and the distances (a list of numbers).
 *
 * @param {Array<{name: string, ref: Object}>} rows the variables of the frame
 * @param {string[]} keys the keys of the nodes
 * @param {Object<string, Object>} all
 * @returns {{names: Object<number, string[]>, visited: Set<number>, dist: Object<number, string>}}
 */
export const graphMarks = (rows, keys, all) => {
    const index = new Map(keys.map((key, i) => [key, i]));
    const names = {};
    const visited = new Set();
    const dist = {};
    rows.forEach((row) => {
        if ('v' in row.ref && NODE_VARS.test(row.name) && index.has(text(row.ref))) {
            (names[index.get(text(row.ref))] ||= []).push(row.name);
            return;
        }
        const node = 'r' in row.ref ? all[row.ref.r] : row.ref.node;
        if (!node || !Array.isArray(node.items)) {
            return;
        }
        if (VISITED_NAME.test(row.name)) {
            if (node.k === 'set') {
                node.items.forEach((item) => index.has(text(item)) && visited.add(index.get(text(item))));
            } else if (['list', 'tuple'].includes(node.k)) {
                node.items.forEach((item, i) => {
                    if (i < keys.length && /^(true|1)$/i.test(text(item))) {
                        visited.add(i);
                    }
                });
            } else if (node.k === 'dict') {
                node.items.forEach(([key, value]) => {
                    if (index.has(text(key)) && /^(true|1)$/i.test(text(value))) {
                        visited.add(index.get(text(key)));
                    }
                });
            }
        } else if (DIST_NAME.test(row.name) && ['list', 'tuple'].includes(node.k) && node.items.length === keys.length) {
            node.items.forEach((item, i) => {
                const n = matrixNumber(text(item));
                if (n !== null) {
                    dist[i] = n === Infinity ? '∞' : text(item);
                }
            });
        }
    });
    return {names, visited, dist};
};

/**
 * The graphs among the variables of a stop, by the id of the object (lists and dicts) or of the matrix.
 *
 * @param {Array<{func: string, rows: Array<{name: string, ref: Object}>}>} frames innermost first
 * @param {Object<string, Object>} all heap objects
 * @returns {Object<string, Object>} graph: name, kind (list, dict, matrix), keys, edges, directed, weighted, rowIds (the
 *     id of the row of each node, null for rows drawn in place), inner (ids of the pairs with weights), marks from the
 *     variables of all frames (the innermost of each name); or {name, kind, large: count} above MAX_NODES nodes
 */
export const findGraphs = (frames, all) => {
    const graphs = {};
    // The variables of all frames, the innermost one of each name: a function that reads a global graph has u, v and
    // visited as its own variables (in recursion the deepest call wins).
    const seen = new Set();
    const visible = frames.flatMap((frame) => frame.rows).filter((row) => !seen.has(row.name) && seen.add(row.name));
    frames.forEach((frame) => frame.rows.forEach((row) => {
        const id = 'r' in row.ref ? row.ref.r : null;
        const node = id ? all[id] : null;
        if (!node || graphs[id]) {
            return;
        }
        let found = null;
        if (MATRIX_NAME.test(row.name)) {
            found = adjacencyMatrix(node, all);
        }
        if (!found && LIST_NAME.test(row.name) && ['list', 'tuple', 'dict'].includes(node.k)) {
            found = adjacencyList(node, all);
        }
        if (!found || !found.keys.length) {
            return;
        }
        if (found.keys.length > MAX_NODES) {
            graphs[id] = {name: row.name, kind: found.kind, large: found.keys.length};
            return;
        }
        const directed = !symmetric(found.edges);
        // An undirected graph: each edge once.
        const edges = directed ? found.edges : found.edges.filter((e) => e.from <= e.to);
        graphs[id] = {name: row.name, kind: found.kind, keys: found.keys, edges, directed,
            weighted: edges.some((e) => e.w !== null), rowIds: found.rowIds, inner: found.inner || [],
            marks: graphMarks(visible, found.keys, all)};
    }));
    return graphs;
};

/**
 * The places of the nodes of a graph in a square of the given size: on a circle up to 12 nodes, otherwise a few
 * steps of a force layout that always starts from the circle (no randomness, so a step of the program does not move
 * the nodes about).
 *
 * @param {number} count number of nodes
 * @param {Array<{from: number, to: number}>} edges
 * @param {number} size side of the square
 * @returns {Array<{x: number, y: number}>}
 */
export const graphLayout = (count, edges, size) => {
    const c = size / 2;
    const radius = count > 1 ? c - 24 : 0;
    const points = Array.from({length: count}, (_, i) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(count, 1);
        return {x: c + radius * Math.cos(angle), y: c + radius * Math.sin(angle)};
    });
    if (count <= 12) {
        return points;
    }
    const k = Math.sqrt((size * size) / count) * 0.8;
    let temperature = size / 10;
    for (let step = 0; step < 120; step++) {
        const moves = points.map(() => ({x: 0, y: 0}));
        for (let a = 0; a < count; a++) {
            for (let b = a + 1; b < count; b++) {
                const dx = points[a].x - points[b].x || 0.01;
                const dy = points[a].y - points[b].y || 0.01;
                const d = Math.max(Math.hypot(dx, dy), 0.01);
                const push = (k * k) / d;
                moves[a].x += (dx / d) * push;
                moves[a].y += (dy / d) * push;
                moves[b].x -= (dx / d) * push;
                moves[b].y -= (dy / d) * push;
            }
        }
        edges.forEach(({from, to}) => {
            if (from === to) {
                return;
            }
            const dx = points[from].x - points[to].x;
            const dy = points[from].y - points[to].y;
            const d = Math.max(Math.hypot(dx, dy), 0.01);
            const pull = (d * d) / k;
            moves[from].x -= (dx / d) * pull;
            moves[from].y -= (dy / d) * pull;
            moves[to].x += (dx / d) * pull;
            moves[to].y += (dy / d) * pull;
        });
        for (let i = 0; i < count; i++) {
            const d = Math.max(Math.hypot(moves[i].x, moves[i].y), 0.01);
            const move = Math.min(d, temperature);
            points[i].x = Math.min(size - 18, Math.max(18, points[i].x + (moves[i].x / d) * move));
            points[i].y = Math.min(size - 18, Math.max(18, points[i].y + (moves[i].y / d) * move));
        }
        temperature *= 0.96;
    }
    return points;
};
