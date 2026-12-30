<?php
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
 * Tiny CodeLab plugin info.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_codelab;

use context;
use editor_tiny\editor;
use editor_tiny\plugin;
use editor_tiny\plugin_with_buttons;
use editor_tiny\plugin_with_configuration;
use editor_tiny\plugin_with_menuitems;
use tiny_codelab\local\languages;
use tiny_codelab\local\runtime;

/**
 * Tiny CodeLab plugin info.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class plugininfo extends plugin implements plugin_with_buttons, plugin_with_configuration, plugin_with_menuitems {
    /**
     * Whether the plugin is available in the given context.
     *
     * @param context $context
     * @param array $options
     * @param array $fpoptions
     * @param editor|null $editor
     * @return bool
     */
    public static function is_enabled(context $context, array $options, array $fpoptions, ?editor $editor = null): bool {
        return has_capability('tiny/codelab:viewplugin', $context);
    }

    /**
     * Toolbar buttons provided by the plugin.
     *
     * @return string[]
     */
    public static function get_available_buttons(): array {
        return ['tiny_codelab/codelab'];
    }

    /**
     * Menu items provided by the plugin.
     *
     * @return string[]
     */
    public static function get_available_menuitems(): array {
        return ['tiny_codelab/codelab'];
    }

    /**
     * Settings for the dialog: the address of Pyodide, for Python in the browser ('' when it is turned off), and the
     * languages offered.
     *
     * @param context $context
     * @param array $options
     * @param array $fpoptions
     * @param editor|null $editor
     * @return array
     */
    public static function get_plugin_configuration_for_context(
        context $context,
        array $options,
        array $fpoptions,
        ?editor $editor = null
    ): array {
        return [
            'pyodide' => runtime::config()['pyodide'],
            // Languages teachers can choose (the dialog keeps the language of the example being edited).
            'languages' => languages::offered(),
            'interactive' => runtime::config()['interactive'],
            // Languages whose programs can have a database (C# on the CodeLab runner 0.49).
            'databases' => languages::databases(),
            'theme' => runtime::config()['theme'],
        ];
    }
}
