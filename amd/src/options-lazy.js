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
 * Options of tiny_codelab (from plugininfo::get_plugin_configuration_for_context).
 *
 * @module     tiny_codelab/options-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getPluginOptionName} from 'editor_tiny/options';
import {pluginName} from './common';

const pyodideName = getPluginOptionName(pluginName, 'pyodide');
const languagesName = getPluginOptionName(pluginName, 'languages');
const interactiveName = getPluginOptionName(pluginName, 'interactive');
const databasesName = getPluginOptionName(pluginName, 'databases');
const themeName = getPluginOptionName(pluginName, 'theme');

/**
 * Register the options of the plugin with the editor.
 *
 * @param {TinyMCE} editor
 */
export const register = (editor) => {
    editor.options.register(pyodideName, {processor: 'string', 'default': ''});
    editor.options.register(languagesName, {processor: 'array', 'default': []});
    editor.options.register(interactiveName, {processor: 'array', 'default': []});
    editor.options.register(databasesName, {processor: 'array', 'default': []});
    editor.options.register(themeName, {processor: 'string', 'default': 'auto'});
};

/**
 * Languages teachers can choose (languages::offered() of tiny_codelab); empty when not known.
 *
 * @param {TinyMCE} editor
 * @returns {string[]}
 */
export const getLanguages = (editor) => editor.options.get(languagesName);

/**
 * Languages that run on the interactive server (the input is typed while the program runs).
 *
 * @param {TinyMCE} editor
 * @returns {string[]}
 */
export const getInteractive = (editor) => editor.options.get(interactiveName);

/**
 * Languages whose programs can have a database on this site (languages::databases() of tiny_codelab).
 *
 * @param {TinyMCE} editor
 * @returns {string[]}
 */
export const getDatabases = (editor) => editor.options.get(databasesName);

/**
 * Address of Pyodide for Python in the browser, or '' when it is turned off.
 *
 * @param {TinyMCE} editor
 * @returns {string}
 */
export const getPyodide = (editor) => editor.options.get(pyodideName);

/**
 * Default theme for code blocks: 'auto', 'vs', 'vs-dark' or 'hc-black'.
 *
 * @param {TinyMCE} editor
 * @returns {string}
 */
export const getTheme = (editor) => editor.options.get(themeName);
