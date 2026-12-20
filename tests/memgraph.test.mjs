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
 * Tests of tiny_codelab/memgraph: binary trees and graphs found on the model of the memory view, and their layout.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {findTrees, findGraphs, graphLayout, graphMarks, symmetric, treeFields} from '../amd/src/memgraph-lazy.js';
import {buildView} from '../amd/src/memview-lazy.js';

/**
 * A Python node object of the memory view.
 *
 * @param {string} val
 * @param {?string} left id or null
 * @param {?string} right id or null
 * @returns {Object}
 */
const pyNode = (val, left, right) => ({t: 'Node', k: 'object', n: 3, items: [
    [{v: 'val'}, {v: val}],
    [{v: 'left'}, left ? {r: left} : {v: 'None'}],
    [{v: 'right'}, right ? {r: right} : {v: 'None'}],
]});

test('Python: a binary search tree, its root, in-order places and null children', () => {
    //       8
    //     3   10
    //    1 6     14
    const heap = {
        a: pyNode('8', 'b', 'c'), b: pyNode('3', 'd', 'e'), c: pyNode('10', null, 'f'),
        d: pyNode('1', null, null), e: pyNode('6', null, null), f: pyNode('14', null, null),
    };
    const stack = [{func: '', line: 9, vars: {}, refs: {root: {r: 'a'}, cur: {r: 'c'}}}];
    const view = buildView(stack, heap);
    assert.deepEqual(Object.keys(view.trees), ['a']);
    const tree = view.trees.a;
    const byLabel = Object.fromEntries(tree.nodes.map((n) => [n.label, n]));
    assert.deepEqual(['1', '3', '6', '8', '10', '14'].map((l) => byLabel[l].x), [0, 1, 2, 3, 4, 5], 'in-order places');
    assert.deepEqual(['8', '3', '1'].map((l) => byLabel[l].depth), [0, 1, 2]);
    assert.equal(tree.width, 6);
    assert.equal(tree.depth, 2);
    assert.equal(tree.edges.length, 5);
    // 6 nodes have 7 null children.
    assert.equal(tree.nulls.length, 7);
    // No two nodes share a place, and each child is under its parent (lower and on its side).
    const places = new Set(tree.nodes.map((n) => `${n.x},${n.depth}`));
    assert.equal(places.size, tree.nodes.length);
    tree.edges.forEach((edge) => {
        const from = tree.nodes.find((n) => n.id === edge.from);
        const to = tree.nodes.find((n) => n.id === edge.to);
        assert.equal(to.depth, from.depth + 1);
    });
    assert.match(byLabel['8'].title, /val = 8, left = Node, right = Node/);
});

test('not a tree: a cycle and a shared child; one node alone is left as an object', () => {
    const cycle = {a: pyNode('1', 'b', null), b: pyNode('2', 'a', null)};
    assert.deepEqual(findTrees(cycle, ['a', 'b']), {});
    const shared = {a: pyNode('1', 'b', 'c'), b: pyNode('2', 'd', null), c: pyNode('3', 'd', null), d: pyNode('4', null, null)};
    assert.deepEqual(findTrees(shared, ['a', 'b', 'c', 'd']), {});
    assert.deepEqual(findTrees({a: pyNode('1', null, null)}, ['a']), {});
    // Objects without left and right are no tree nodes.
    assert.equal(treeFields({t: 'P', k: 'object', items: [[{v: 'x'}, {v: '1'}], [{v: 'next'}, {v: 'None'}]]}), null);
    // l and r are children too, the value is key.
    const lr = {t: 'T', k: 'object', items: [[{v: 'key'}, {v: '5'}], [{v: 'l'}, {v: 'None'}], [{v: 'r'}, {v: 'None'}]]};
    assert.equal(treeFields(lr).value.v, '5');
});

test('C: a tree of structs found through the pointers of the runner', () => {
    const stack = [{func: 'main', line: 12, vars: {root: '0x9000', n: '3'}, addrs: {root: [0x1000, 8, 0]}}];
    const targets = {
        '0x9000': '{val = 5, left = 0x9020, right = 0x9040}',
        '0x9020': '{val = 2, left = 0x0, right = 0x0}',
        '0x9040': '{val = 9, left = 0x0, right = 0x0}',
    };
    const view = buildView(stack, null, null, new Set(), targets);
    const tree = view.trees['@0x9000'];
    assert.ok(tree, 'the root is the object root points to');
    assert.deepEqual(tree.nodes.map((n) => n.label), ['2', '5', '9']);
    assert.equal(tree.nulls.length, 4);
});

test('graph: a Python adjacency list, undirected, with the marks of BFS', () => {
    const heap = {
        g: {t: 'list', k: 'list', n: 3, items: [{r: 'r0'}, {r: 'r1'}, {r: 'r2'}]},
        r0: {t: 'list', k: 'list', n: 2, items: [{v: '1'}, {v: '2'}]},
        r1: {t: 'list', k: 'list', n: 1, items: [{v: '0'}]},
        r2: {t: 'list', k: 'list', n: 1, items: [{v: '0'}]},
        vis: {t: 'list', k: 'list', n: 3, items: [{v: 'True'}, {v: 'False'}, {v: 'True'}]},
        dist: {t: 'list', k: 'list', n: 3, items: [{v: '0'}, {v: 'inf'}, {v: '1'}]},
    };
    const stack = [
        {func: 'bfs', line: 7, vars: {}, refs: {adj: {r: 'g'}, visited: {r: 'vis'}, dist: {r: 'dist'}, u: {v: '2'}}},
        {func: '', line: 20, vars: {}, refs: {adj: {r: 'g'}}},
    ];
    const view = buildView(stack, heap);
    const graph = view.graphs.g;
    assert.equal(graph.kind, 'list');
    assert.deepEqual(graph.keys, ['0', '1', '2']);
    assert.equal(graph.directed, false);
    assert.deepEqual(graph.edges.map((e) => [e.from, e.to]), [[0, 1], [0, 2]], 'each undirected edge once');
    assert.deepEqual(graph.rowIds, ['r0', 'r1', 'r2']);
    assert.deepEqual(graph.marks.names, {2: ['u']});
    assert.deepEqual([...graph.marks.visited], [0, 2]);
    assert.deepEqual(graph.marks.dist, {0: '0', 1: '∞', 2: '1'});
});

test('graph: weighted pairs (directed), a dict of lists and a matrix with INF', () => {
    const heap = {
        g: {t: 'list', k: 'list', n: 2, items: [{r: 'a'}, {r: 'b'}]},
        a: {t: 'list', k: 'list', n: 1, items: [{r: 'p'}]},
        b: {t: 'list', k: 'list', n: 0, items: []},
        p: {t: 'tuple', k: 'tuple', n: 2, items: [{v: '1'}, {v: '7'}]},
        d: {t: 'dict', k: 'dict', n: 2, items: [[{v: "'A'"}, {r: 'da'}], [{v: "'B'"}, {r: 'db'}]]},
        da: {t: 'list', k: 'list', n: 1, items: [{v: "'B'"}]},
        db: {t: 'list', k: 'list', n: 1, items: [{v: "'C'"}]},
    };
    const stack = [{func: '', line: 3, vars: {}, refs: {g: {r: 'g'}, graph: {r: 'd'}}}];
    const view = buildView(stack, heap);
    assert.equal(view.graphs.g.directed, true);
    assert.equal(view.graphs.g.weighted, true);
    assert.deepEqual(view.graphs.g.edges, [{from: 0, to: 1, w: '7'}]);
    assert.deepEqual(view.graphs.g.inner, ['p'], 'the pairs are drawn as weights, not as boxes');
    assert.deepEqual(view.graphs.d.keys, ["'A'", "'B'", "'C'"], 'a key that is only a neighbour is a node too');
    assert.equal(view.graphs.d.kind, 'dict');
    // C: an adjacency matrix with INF, symmetric, weighted.
    const c = buildView([{func: 'main', line: 1, vars: {w: '{{0, 4, 1000000000}, {4, 0, 2}, {1000000000, 2, 0}}'}}], null);
    const m = Object.values(c.graphs)[0];
    assert.equal(m.kind, 'matrix');
    assert.equal(m.directed, false);
    assert.deepEqual(m.edges, [{from: 0, to: 1, w: '4'}, {from: 1, to: 2, w: '2'}]);
    // A 0/1 matrix has no weights; a list of numbers with other names is no graph.
    const plain = buildView([{func: 'main', line: 1, vars: {adj: '{{0, 1}, {0, 0}}', t: '{{0, 1}, {1, 0}}'}}], null);
    const graphs = Object.values(plain.graphs);
    assert.equal(graphs.length, 1);
    assert.equal(graphs[0].weighted, false);
    assert.equal(graphs[0].directed, true);
    // Neighbours outside the nodes: no graph.
    const bad = buildView([{func: 'main', line: 1, vars: {adj: '{{5}, {0}}'}}], null);
    assert.deepEqual(bad.graphs, {});
});

test('graph: too many nodes is a note, marks from a set, symmetric edges', () => {
    const rows = {};
    const items = [];
    for (let i = 0; i < 70; i++) {
        rows[`r${i}`] = {t: 'list', k: 'list', n: 0, items: []};
        items.push({r: `r${i}`});
    }
    const heap = {g: {t: 'list', k: 'list', n: 70, items}, ...rows};
    const graphs = findGraphs([{func: '', rows: [{name: 'adj', ref: {r: 'g'}}]}], heap);
    assert.deepEqual(graphs.g, {name: 'adj', kind: 'list', large: 70});
    const marks = graphMarks([{name: 'seen', ref: {r: 's'}}, {name: 'cur', ref: {v: "'B'"}}], ["'A'", "'B'"],
        {s: {t: 'set', k: 'set', n: 1, items: [{v: "'A'"}]}});
    assert.deepEqual([...marks.visited], [0]);
    assert.deepEqual(marks.names, {1: ['cur']});
    assert.equal(symmetric([{from: 0, to: 1, w: null}, {from: 1, to: 0, w: null}]), true);
    assert.equal(symmetric([{from: 0, to: 1, w: '2'}, {from: 1, to: 0, w: '3'}]), false);
});

test('graph: a global graph is marked from the variables of the function that walks it (deepest call)', () => {
    const heap = {
        g: {t: 'dict', k: 'dict', n: 2, items: [[{v: "'A'"}, {r: 'a'}], [{v: "'B'"}, {r: 'b'}]]},
        a: {t: 'list', k: 'list', n: 1, items: [{v: "'B'"}]},
        b: {t: 'list', k: 'list', n: 0, items: []},
        s: {t: 'set', k: 'set', n: 2, items: [{v: "'A'"}, {v: "'B'"}]},
    };
    const stack = [
        {func: 'dfs', line: 13, vars: {}, refs: {node: {v: "'B'"}}},
        {func: 'dfs', line: 15, vars: {}, refs: {node: {v: "'A'"}, nxt: {v: "'B'"}}},
        {func: '', line: 19, vars: {}, refs: {graph: {r: 'g'}, seen: {r: 's'}}},
    ];
    const marks = buildView(stack, heap).graphs.g.marks;
    assert.deepEqual(marks.names, {1: ['node', 'nxt']}, 'node of the deepest call, nxt of the call above');
    assert.deepEqual([...marks.visited], [0, 1]);
});

test('graph layout: a circle up to 12 nodes, inside the square and the same every time above', () => {
    const circle = graphLayout(4, [], 200);
    assert.equal(Math.round(circle[0].x), 100);
    assert.ok(circle[0].y < circle[2].y, 'the first node on top');
    const edges = Array.from({length: 19}, (_, i) => ({from: i, to: i + 1}));
    const a = graphLayout(20, edges, 400);
    const b = graphLayout(20, edges, 400);
    assert.deepEqual(a, b, 'no randomness');
    a.forEach((p) => assert.ok(p.x >= 18 && p.x <= 382 && p.y >= 18 && p.y <= 382));
    const near = a.filter((p, i) => a.some((q, j) => j !== i && Math.hypot(p.x - q.x, p.y - q.y) < 10));
    assert.equal(near.length, 0, 'no two nodes on top of each other');
});
