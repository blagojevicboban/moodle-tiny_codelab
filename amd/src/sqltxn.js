// This file is part of Moodle - https://moodle.org/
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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * SQL transactions: two sessions (A and B) on one database of the CodeLab runner (0.29.0 or newer), side by side.
 * Each pane runs its own statements; a statement that waits for a lock of the other session shows "waiting" until the
 * other session commits or rolls back.
 *
 * @module     tiny_codelab/sqltxn
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Ajax from 'core/ajax';
import {getStrings} from 'core/str';
import Templates from 'core/templates';
import Notification from 'core/notification';
import {component} from './common';
import {stripLayoutComments} from './sqlddl-lazy';

/** The panes and the statements they start with. */
const PANES = [
    {id: 'A', code: 'START TRANSACTION;\n'},
    {id: 'B', code: ''},
];

/**
 * The first table of the setup, for the example statement of pane B.
 *
 * @param {string} setup
 * @returns {string}
 */
export const firstTable = (setup) => {
    const m = String(setup || '').match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([A-Za-z_][\w$]*)`?/i);
    return m ? m[1] : '';
};

/**
 * Mount the transaction panel: start, two panes, end.
 *
 * @param {HTMLElement} panel
 * @param {Object} options
 * @param {string} [options.setup] hidden setup of the example (tables and data)
 * @param {number} [options.contextid]
 * @returns {Promise<void>}
 */
export const mountSqlTxn = async(panel, {setup = '', contextid = M.cfg.contextid}) => {
    const keys = ['sqltxn_title', 'sqltxn_intro', 'sqltxn_start', 'sqltxn_stop', 'sqltxn_runin', 'sqltxn_pane',
        'sqltxn_waiting', 'sqltxn_ready', 'sqltxn_ended', 'sqltxn_needrunner', 'sqltxn_connecting'];
    const values = await getStrings(keys.map((key) => ({key, component})));
    const s = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    const table = firstTable(setup);
    const context = {
        title: s.sqltxn_title,
        intro: s.sqltxn_intro,
        start: s.sqltxn_start,
        stop: s.sqltxn_stop,
        panes: PANES.map((p) => ({
            id: p.id,
            name: s.sqltxn_pane.replace('{$a}', p.id),
            runin: s.sqltxn_runin.replace('{$a}', p.id),
            code: p.id === 'B' && table ? `SELECT * FROM ${table};\n` : p.code,
        })),
    };
    const {html, js} = await Templates.renderForPromise('tiny_codelab/sqltxn', context);
    Templates.replaceNodeContents(panel, html, js);

    const q = (sel) => panel.querySelector(sel);
    const status = q('[data-region="txn-status"]');
    const startBtn = q('[data-action="txn-start"]');
    const stopBtn = q('[data-action="txn-stop"]');
    const pane = (id) => ({
        code: q(`[data-pane="${id}"] [data-region="txn-code"]`),
        run: q(`[data-pane="${id}"] [data-action="txn-run"]`),
        out: q(`[data-pane="${id}"] [data-region="txn-out"]`),
        state: q(`[data-pane="${id}"] [data-region="txn-state"]`),
    });
    let ws = null;
    let ready = false;
    const setRunning = (on) => {
        startBtn.hidden = on;
        stopBtn.hidden = !on;
        PANES.forEach((p) => {
            pane(p.id).run.disabled = !on;
        });
    };
    const append = (id, text, err = false) => {
        const span = document.createElement('span');
        if (err) {
            span.className = 'text-danger';
        }
        span.textContent = text;
        pane(id).out.append(span);
        pane(id).out.scrollTop = pane(id).out.scrollHeight;
    };
    const end = (text) => {
        ready = false;
        ws = null;
        setRunning(false);
        status.textContent = text;
        PANES.forEach((p) => {
            pane(p.id).state.textContent = '';
        });
    };

    startBtn.addEventListener('click', async() => {
        status.textContent = s.sqltxn_connecting;
        PANES.forEach((p) => pane(p.id).out.replaceChildren());
        let grant;
        try {
            grant = await Ajax.call([{methodname: 'tiny_codelab_session', args: {contextid, lang: 'mysql'}}])[0];
        } catch (e) {
            Notification.exception(e);
            status.textContent = '';
            return;
        }
        if (grant.status !== 'ok') {
            status.textContent = s.sqltxn_needrunner;
            return;
        }
        ws = new WebSocket(`${grant.url}?token=${encodeURIComponent(grant.token)}`);
        ws.onopen = () => ws.send(JSON.stringify({type: 'start', lang: 'mysql', txn: true, code: '-- transactions',
            setup: stripLayoutComments(setup)}));
        ws.onmessage = (event) => {
            const m = JSON.parse(event.data);
            if (m.type === 'txnready') {
                ready = true;
                setRunning(true);
                status.textContent = s.sqltxn_ready;
            } else if ((m.type === 'out' || m.type === 'err') && m.pane) {
                append(m.pane, m.data, m.type === 'err');
            } else if (m.type === 'err' && !m.pane) {
                status.textContent = m.data;
            } else if (m.type === 'busy') {
                pane(m.pane).state.textContent = s.sqltxn_waiting;
                pane(m.pane).run.disabled = true;
            } else if (m.type === 'done') {
                pane(m.pane).state.textContent = '';
                pane(m.pane).run.disabled = false;
            } else if (m.type === 'exit' || m.type === 'error') {
                // A runner before 0.29.0 runs the start as a plain SQL run and ends without txnready.
                end(ready ? s.sqltxn_ended : (m.message || s.sqltxn_needrunner));
            }
        };
        ws.onclose = () => {
            if (ws) {
                end(s.sqltxn_ended);
            }
        };
    });
    stopBtn.addEventListener('click', () => {
        ws?.send(JSON.stringify({type: 'stop'}));
    });
    PANES.forEach((p) => {
        pane(p.id).run.addEventListener('click', () => {
            const code = pane(p.id).code.value;
            if (!ws || !ready || code.trim() === '') {
                return;
            }
            // The mariadb client writes each statement before its result, so the pane shows what ran.
            ws.send(JSON.stringify({type: 'sql', pane: p.id, code}));
        });
    });
    setRunning(false);
};
