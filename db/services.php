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
 * Web services of tiny_codelab.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$functions = [
    'tiny_codelab_run' => [
        'classname' => 'tiny_codelab\external\run',
        'description' => 'Run a program on the Jobe server.',
        'type' => 'write',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/codelab:run',
    ],
    'tiny_codelab_measure' => [
        'classname' => 'tiny_codelab\external\measure',
        'description' => 'Measure the run time of a program for several sizes of its input on the CodeLab runner.',
        'type' => 'write',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/codelab:run',
    ],
    'tiny_codelab_ai_hint' => [
        'classname' => 'tiny_codelab\external\ai_hint',
        'description' => 'Ask the AI of the site to explain a compiler message or an error of a program.',
        'type' => 'write',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/codelab:aihint',
    ],
    'tiny_codelab_session' => [
        'classname' => 'tiny_codelab\external\session',
        'description' => 'A token for running a program interactively on the CodeLab runner.',
        'type' => 'write',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/codelab:run',
    ],
    'tiny_codelab_analysis' => [
        'classname' => 'tiny_codelab\external\analysis',
        'description' => 'A token for the C# or Java language service of the CodeLab runner (typing help and errors while typing).',
        'type' => 'read',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/codelab:run',
    ],
];
