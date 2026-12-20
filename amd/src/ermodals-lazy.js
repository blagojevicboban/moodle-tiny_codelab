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
 * Mustache-backed modal dialogs for editing ER diagram tables, relationships and sample INSERT rows.
 *
 * @module     tiny_codelab/ermodals-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import ModalSaveCancel from 'core/modal_save_cancel';
import {generateRows} from './sqlgen';
import ModalEvents from 'core/modal_events';
import Templates from 'core/templates';
import {syncColumnKeyFlags} from './sqlddl-lazy';

let modalSeq = 0;

/**
 * Create a new editable column row DOM element matching er_table_form.mustache.
 *
 * @param {string} uniqid
 * @param {Object} s strings
 * @param {Object} [col]
 * @returns {HTMLTableRowElement}
 */
const buildColumnRow = (uniqid, s, col = {}) => {
    const tr = document.createElement('tr');
    tr.dataset.region = 'col-row';

    const textCell = (field, value, label, listId = '') => {
        const td = document.createElement('td');
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'form-control form-control-sm font-monospace';
        input.dataset.field = field;
        input.value = value || '';
        input.spellcheck = false;
        input.setAttribute('aria-label', label);
        if (listId) {
            input.setAttribute('list', listId);
        }
        td.append(input);
        return td;
    };

    const checkCell = (field, checked, label) => {
        const td = document.createElement('td');
        td.className = 'text-center';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.className = 'form-check-input';
        input.dataset.field = field;
        input.checked = Boolean(checked);
        input.setAttribute('aria-label', label);
        td.append(input);
        return td;
    };

    const removeTd = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-sm btn-outline-danger';
    removeBtn.dataset.action = 'remove-col';
    removeBtn.setAttribute('aria-label', s.erremovecol);
    removeBtn.textContent = '\u00d7';
    removeTd.append(removeBtn);

    tr.append(
        textCell('name', col.name || '', s.ercolname),
        textCell('type', col.type || 'VARCHAR(100)', s.ercoltype, `${uniqid}-types`),
        checkCell('pk', col.pk, 'PK'),
        checkCell('notNull', col.notNull, 'NOT NULL'),
        checkCell('unique', col.unique, 'UNIQUE'),
        checkCell('autoIncrement', col.autoIncrement, 'AUTO_INCREMENT'),
        textCell('defaultValue', col.defaultValue || '', s.ercoldefault),
        removeTd
    );
    return tr;
};

/**
 * Read column definitions from the table modal tbody.
 *
 * @param {HTMLElement} tbody
 * @returns {Array<Object>}
 */
const readColumnRows = (tbody) => {
    const rows = [...tbody.querySelectorAll('[data-region="col-row"]')];
    return rows.map((tr) => {
        const val = (f) => tr.querySelector(`[data-field="${f}"]`)?.value.trim() || '';
        const chk = (f) => Boolean(tr.querySelector(`[data-field="${f}"]`)?.checked);
        const def = val('defaultValue');
        return {
            name: val('name'),
            type: val('type') || 'INT',
            pk: chk('pk'),
            fk: false,
            notNull: chk('notNull') || chk('pk'),
            unique: chk('unique'),
            autoIncrement: chk('autoIncrement'),
            defaultValue: def === '' ? null : def,
        };
    }).filter((c) => c.name !== '');
};

/**
 * Open the Add/Edit Table modal.
 *
 * @param {Object} options
 * @param {?Object} options.table existing table or null for new
 * @param {Object<string, string>} options.strings
 * @param {function(Object): void} options.onSave
 * @param {?function(): void} [options.onDelete]
 */
export const openTableModal = async({table, strings, onSave, onDelete = null}) => {
    const uniqid = `ert${++modalSeq}`;
    const isEdit = Boolean(table);
    const initialCols = isEdit
        ? table.columns.map((c) => ({...c, defaultValue: c.defaultValue ?? ''}))
        : [
            {name: 'id', type: 'INT', pk: true, notNull: true, unique: false, autoIncrement: true, defaultValue: ''},
            {name: 'name', type: 'VARCHAR(100)', pk: false, notNull: true, unique: false, autoIncrement: false, defaultValue: ''},
        ];

    const body = await Templates.render('tiny_codelab/er_table_form', {
        uniqid,
        name: isEdit ? table.name : '',
        isEdit,
        columns: initialCols,
    });

    const modal = await ModalSaveCancel.create({
        title: isEdit ? strings.eredittable.replace('{$a}', table.name) : strings.eraddtable,
        body,
        large: true,
        removeOnClose: true,
        show: true,
    });

    const root = modal.getRoot()[0];
    await modal.getBodyPromise();
    const tbody = root.querySelector('[data-region="col-rows"]');
    const nameInput = root.querySelector('[data-region="table-name"]');
    const errorEl = root.querySelector('[data-region="form-error"]');

    root.querySelector('[data-action="add-col"]')?.addEventListener('click', () => {
        const row = buildColumnRow(uniqid, strings);
        tbody.append(row);
        row.querySelector('[data-field="name"]')?.focus();
    });

    tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="remove-col"]');
        if (btn) {
            btn.closest('tr')?.remove();
        }
    });

    root.querySelector('[data-action="delete-table"]')?.addEventListener('click', () => {
        if (onDelete) {
            onDelete();
        }
        modal.hide();
    });

    modal.getRoot().on(ModalEvents.save, (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        const columns = readColumnRows(tbody);
        if (!name || !columns.length) {
            errorEl.textContent = strings.ertableinvalid;
            errorEl.hidden = false;
            return;
        }
        const primaryKey = columns.filter((c) => c.pk).map((c) => c.name);
        const colNamesLow = new Set(columns.map((c) => c.name.toLowerCase()));
        const foreignKeys = isEdit
            ? (table.foreignKeys || []).filter((fk) => fk.columns.every((c) => colNamesLow.has(c.toLowerCase())))
            : [];
        const uniqueKeys = isEdit ? (table.uniqueKeys || []) : [];
        const updated = {
            ...(isEdit ? table : {locked: false, source: 'editor', rows: [], totalRows: 0, warnings: []}),
            name,
            columns,
            primaryKey,
            uniqueKeys,
            foreignKeys,
        };
        syncColumnKeyFlags(updated);
        onSave(updated);
        modal.hide();
    });

    nameInput?.focus();
};

/**
 * Populate a select element with column names of a table.
 *
 * @param {HTMLSelectElement} select
 * @param {?Object} table
 */
const fillColumnSelect = (select, table) => {
    select.replaceChildren();
    if (!table) {
        return;
    }
    const pkLow = new Set((table.primaryKey || []).map((c) => c.toLowerCase()));
    table.columns.forEach((col) => {
        const opt = document.createElement('option');
        opt.value = col.name;
        opt.textContent = `${col.name} (${col.type})`;
        if (pkLow.has(col.name.toLowerCase())) {
            opt.selected = true;
        }
        select.append(opt);
    });
};

/**
 * Open the Add Relationship (1:N, 1:1 or N:M) modal.
 *
 * @param {Object} options
 * @param {Array<Object>} options.tables all tables in the schema
 * @param {string} [options.defaultFrom='']
 * @param {string} [options.defaultFromCol='']
 * @param {string} [options.defaultTo='']
 * @param {Object<string, string>} options.strings
 * @param {function(Object): void} options.onSave receives {mode: 'fk'|'nm', fromTable, fkCol, fkType, toTable, toCol,
 *     cardinality, onDelete, onUpdate, junctionTable}
 */
export const openRelationModal = async({
    tables,
    defaultFrom = '',
    defaultFromCol = '',
    defaultTo = '',
    strings,
    onSave,
}) => {
    const mutable = tables.filter((t) => !t.locked);
    if (!mutable.length || !tables.length) {
        return;
    }
    const uniqid = `err${++modalSeq}`;
    const fromName = defaultFrom || mutable[0].name;
    const toName = defaultTo || (tables.find((t) => t.name !== fromName) || tables[0]).name;

    const body = await Templates.render('tiny_codelab/er_relation_form', {
        uniqid,
        fromTables: mutable.map((t) => ({name: t.name, selected: t.name === fromName})),
        toTables: tables.map((t) => ({name: t.name, selected: t.name === toName})),
        junctionName: `${fromName}_${toName}`,
    });

    const modal = await ModalSaveCancel.create({
        title: strings.eraddrelation,
        body,
        removeOnClose: true,
        show: true,
    });

    const root = modal.getRoot()[0];
    await modal.getBodyPromise();

    const fromSelect = root.querySelector('[data-region="from-table"]');
    const fromColInput = root.querySelector('[data-region="from-col"]');
    const toSelect = root.querySelector('[data-region="to-table"]');
    const toColSelect = root.querySelector('[data-region="to-col"]');
    const cardSelect = root.querySelector('[data-region="cardinality"]');
    const onDeleteSelect = root.querySelector('[data-region="on-delete"]');
    const onUpdateSelect = root.querySelector('[data-region="on-update"]');
    const junctionWrap = root.querySelector('[data-region="junction-wrap"]');
    const junctionInput = root.querySelector('[data-region="junction-name"]');
    const errorEl = root.querySelector('[data-region="form-error"]');

    const byName = (name) => tables.find((t) => t.name === name);
    const syncDefaults = () => {
        const toTbl = byName(toSelect.value);
        fillColumnSelect(toColSelect, toTbl);
        if (!fromColInput.dataset.touched) {
            fromColInput.value = defaultFromCol || `${toSelect.value}_${toColSelect.value || 'id'}`;
        }
        junctionInput.value = `${fromSelect.value}_${toSelect.value}`;
    };

    fromColInput.addEventListener('input', () => {
        fromColInput.dataset.touched = '1';
    });
    fromSelect.addEventListener('change', syncDefaults);
    toSelect.addEventListener('change', syncDefaults);
    cardSelect.addEventListener('change', () => {
        junctionWrap.hidden = cardSelect.value !== 'N:M';
    });
    syncDefaults();

    modal.getRoot().on(ModalEvents.save, (e) => {
        e.preventDefault();
        const card = cardSelect.value;
        const fromTbl = byName(fromSelect.value);
        const toTbl = byName(toSelect.value);
        const toCol = toColSelect.value;
        if (!fromTbl || !toTbl || !toCol) {
            errorEl.textContent = strings.errelationinvalid;
            errorEl.hidden = false;
            return;
        }
        const refColObj = toTbl.columns.find((c) => c.name === toCol);
        const refType = refColObj ? refColObj.type : 'INT';

        if (card === 'N:M') {
            const jName = junctionInput.value.trim() || `${fromTbl.name}_${toTbl.name}`;
            const fromPk = fromTbl.primaryKey[0] || fromTbl.columns[0]?.name || 'id';
            const fromPkType = fromTbl.columns.find((c) => c.name === fromPk)?.type || 'INT';
            const colA = `${fromTbl.name}_${fromPk}`;
            const colB = fromTbl.name === toTbl.name ? `${toTbl.name}_2_${toCol}` : `${toTbl.name}_${toCol}`;
            const junctionTable = {
                name: jName,
                locked: false,
                source: 'editor',
                columns: [
                    {name: colA, type: fromPkType, pk: true, fk: true, notNull: true, unique: false, autoIncrement: false,
                        defaultValue: null},
                    {name: colB, type: refType, pk: true, fk: true, notNull: true, unique: false, autoIncrement: false,
                        defaultValue: null},
                ],
                primaryKey: [colA, colB],
                uniqueKeys: [],
                foreignKeys: [
                    {columns: [colA], refTable: fromTbl.name, refColumns: [fromPk],
                        onDelete: onDeleteSelect.value, onUpdate: onUpdateSelect.value},
                    {columns: [colB], refTable: toTbl.name, refColumns: [toCol],
                        onDelete: onDeleteSelect.value, onUpdate: onUpdateSelect.value},
                ],
                rows: [],
                totalRows: 0,
                warnings: [],
            };
            onSave({mode: 'nm', junctionTable});
            modal.hide();
            return;
        }

        const fkCol = fromColInput.value.trim();
        if (!fkCol) {
            errorEl.textContent = strings.errelationinvalid;
            errorEl.hidden = false;
            return;
        }
        onSave({
            mode: 'fk',
            fromTable: fromTbl.name,
            fkCol,
            fkType: refType,
            toTable: toTbl.name,
            toCol,
            cardinality: card,
            onDelete: onDeleteSelect.value,
            onUpdate: onUpdateSelect.value,
        });
        modal.hide();
    });
};

/**
 * Open the Sample Data (INSERT INTO) modal for a mutable table.
 *
 * @param {Object} options
 * @param {Object} options.table
 * @param {Object<string, string>} options.strings
 * @param {function(Array<Array<string>>): void} options.onSave
 * @param {Array<Object>} [options.tables] all tables of the model, for the keys generated foreign keys take
 */
export const openDataModal = async({table, strings, onSave, tables = []}) => {
    const body = await Templates.render('tiny_codelab/er_data_form', {
        tableName: table.name,
        columns: table.columns.map((c) => ({name: c.name, type: c.type})),
    });

    const modal = await ModalSaveCancel.create({
        title: strings.ereditdata.replace('{$a}', table.name),
        body,
        large: true,
        removeOnClose: true,
        show: true,
    });

    const root = modal.getRoot()[0];
    await modal.getBodyPromise();
    const tbody = root.querySelector('[data-region="data-rows"]');

    const appendRow = (vals = []) => {
        const tr = document.createElement('tr');
        table.columns.forEach((col, i) => {
            const td = document.createElement('td');
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'form-control form-control-sm font-monospace';
            input.value = vals[i] ?? '';
            input.setAttribute('aria-label', col.name);
            td.append(input);
            tr.append(td);
        });
        const delTd = document.createElement('td');
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-sm btn-outline-danger';
        delBtn.setAttribute('aria-label', strings.erremovecol);
        delBtn.textContent = '\u00d7';
        delBtn.addEventListener('click', () => tr.remove());
        delTd.append(delBtn);
        tr.append(delTd);
        tbody.append(tr);
    };

    if (table.rows && table.rows.length) {
        table.rows.forEach((r) => appendRow(r));
    } else {
        appendRow();
    }

    root.querySelector('[data-action="add-row"]')?.addEventListener('click', () => appendRow());
    // Generate rows from the names and types of the columns (tiny_codelab/sqlgen), after the rows there are.
    root.querySelector('[data-action="generate"]')?.addEventListener('click', () => {
        const count = Number(root.querySelector('[data-region="gen-count"]')?.value || 10);
        const current = [...tbody.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('input')].map((i) => i.value))
            .filter((vals) => vals.some((v) => v !== ''));
        tbody.querySelectorAll('tr').forEach((tr) => {
            if ([...tr.querySelectorAll('input')].every((i) => i.value === '')) {
                tr.remove();
            }
        });
        generateRows({...table, rows: current, totalRows: current.length}, count, {tables}).forEach((r) => appendRow(r));
    });

    modal.getRoot().on(ModalEvents.save, (e) => {
        e.preventDefault();
        const rows = [...tbody.querySelectorAll('tr')].map((tr) => (
            [...tr.querySelectorAll('input')].map((inp) => inp.value)
        ));
        onSave(rows);
        modal.hide();
    });
};
