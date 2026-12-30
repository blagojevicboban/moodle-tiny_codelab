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

namespace tiny_codelab\external;

use core_external\external_api;
use tiny_codelab\local\languages;

/**
 * Unit tests for the web service tiny_codelab_run (without a Jobe server).
 *
 * @package    tiny_codelab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_codelab\external\run
 */
final class run_test extends \advanced_testcase {
    /**
     * A student in a course, logged in.
     *
     * @return \context_course
     */
    protected function student_context(): \context_course {
        $course = $this->getDataGenerator()->create_course();
        $user = $this->getDataGenerator()->create_and_enrol($course, 'student');
        $this->setUser($user);
        return \context_course::instance($course->id);
    }

    public function test_not_configured(): void {
        $this->resetAfterTest();
        set_config('jobeserver', '', 'tiny_codelab');
        $context = $this->student_context();
        $result = run::execute($context->id, 'c', 'int main(void) { return 0; }', '');
        $result = external_api::clean_returnvalue(run::execute_returns(), $result);
        $this->assertSame('notconfigured', $result['status']);
    }

    public function test_time_of_the_runner(): void {
        $this->resetAfterTest();
        set_config('jobeserver', '', 'tiny_codelab');
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        $context = $this->student_context();
        // Runner 0.9.0 sends the time of the run; it reaches the browser.
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '1', 'stderr' => '', 'cmpinfo' => '', 'time' => 0.25]));
        $result = external_api::clean_returnvalue(run::execute_returns(), run::execute($context->id, 'c', 'int x;', ''));
        $this->assertSame(['ok', 0.25], [$result['status'], $result['time']]);
        // An older runner sends none: the answer has no time.
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '1', 'stderr' => '', 'cmpinfo' => '']));
        $result = external_api::clean_returnvalue(run::execute_returns(), run::execute($context->id, 'c', 'int x;', ''));
        $this->assertArrayNotHasKey('time', $result);

        // Input files are accepted and output files from the runner pass through clean_returnvalue.
        \curl::mock_response(json_encode([
            'status' => 'ok', 'stdout' => '3', 'stderr' => '', 'cmpinfo' => '',
            'files' => [['name' => 'out.txt', 'text' => "3\n", 'size' => 2]],
        ]));
        $result = external_api::clean_returnvalue(
            run::execute_returns(),
            run::execute($context->id, 'c', 'int x;', '', [['name' => 'in.txt', 'text' => "1 2\n"]])
        );
        $this->assertSame([['name' => 'out.txt', 'text' => "3\n", 'size' => 2]], $result['files']);
    }

    /**
     * Up to 14 files beside the program, 384 KB together; how many a site takes is told by its runner (0.44.0).
     */
    public function test_number_of_files(): void {
        $this->resetAfterTest();
        set_config('jobeserver', '', 'tiny_codelab');
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', '', 'tiny_codelab');
        $this->assertSame(14, languages::max_files());
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        $context = $this->student_context();
        $files = fn(int $count, int $size = 1): array =>
            array_map(fn($i) => ['name' => "f$i.h", 'text' => str_repeat('x', $size)], range(1, $count));
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '1', 'stderr' => '', 'cmpinfo' => '']));
        $this->assertSame('ok', run::execute($context->id, 'c', 'int x;', '', $files(14))['status']);
        $this->assertSame('toolarge', run::execute($context->id, 'c', 'int x;', '', $files(15))['status']);
        $this->assertSame('toolarge', run::execute($context->id, 'c', 'int x;', '', $files(7, 65536))['status']);
        $health = ['ok' => true, 'languages' => ['c']];
        foreach ([[[], 5], [['maxfiles' => 14], 14], [['maxfiles' => 99], 14]] as [$more, $expected]) {
            \cache::make('tiny_codelab', 'languages')->purge();
            \curl::mock_response(json_encode($health + $more));
            $this->assertSame($expected, languages::max_files());
        }
    }

    /**
     * Files in folders: the rule of a path, the languages of the server, and the answer of a site with Jobe.
     */
    public function test_folders(): void {
        $this->resetAfterTest();
        foreach (['a.txt', 'data', 'models/Shape.java', 'a/b/c/D.cs'] as $good) {
            $this->assertTrue(languages::valid_file($good), $good);
        }
        $bad = ['', '/a.c', 'a//b.c', 'a/', '../a.c', 'a/../b.c', 'a.b/c.c', 'a\\b.c', 'a/b/c/d/E.cs', 'prog/a.c', "a.c\n",
            str_repeat('n', 41), str_repeat('f', 41) . '/a.c',
            str_repeat('f', 40) . '/' . str_repeat('g', 40) . '/' . str_repeat('h', 20) . '.c'];
        foreach ($bad as $name) {
            $this->assertFalse(languages::valid_file($name), $name);
        }
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', '', 'tiny_codelab');
        set_config('jobeserver', 'http://jobe.example.org', 'tiny_codelab');
        $this->assertSame([], languages::folder_languages());
        $context = $this->student_context();
        $files = [['name' => 'models/a.h', 'text' => 'x']];
        $this->assertSame('nofolders', run::execute($context->id, 'c', 'int x;', '', $files)['status']);

        set_config('jobeserver', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '1', 'stderr' => '', 'cmpinfo' => '']));
        $this->assertSame('ok', run::execute($context->id, 'c', 'int x;', '', $files)['status']);
        $health = ['ok' => true, 'languages' => ['php', 'python', 'c']];
        foreach ([[[], []], [['folders' => 3], ['c', 'python']]] as [$more, $expected]) {
            \cache::make('tiny_codelab', 'languages')->purge();
            \curl::mock_response(json_encode($health + $more));
            $this->assertSame($expected, languages::folder_languages());
        }
    }

    /**
     * Images of runner 0.37.0 reach the browser; an unknown type and data that is no base64 do not.
     */
    public function test_images_of_the_runner(): void {
        $this->resetAfterTest();
        set_config('jobeserver', '', 'tiny_codelab');
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        $context = $this->student_context();
        $png = ['name' => 'a.png', 'text' => '', 'size' => 9, 'type' => 'image/png', 'data' => 'iVBORw0KGgoAAAA='];
        $large = ['name' => 'b.png', 'text' => '', 'size' => 2000000, 'type' => 'image/png'];
        $plain = ['name' => 'c.txt', 'text' => 'x', 'size' => 1];
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '', 'stderr' => '', 'cmpinfo' => '', 'files' => [
            $png, $large + ['data' => 'not "base64"'], $plain + ['type' => 'text/html', 'data' => 'PGI+'],
        ]]));
        $result = external_api::clean_returnvalue(run::execute_returns(), run::execute($context->id, 'c', 'int x;', ''));
        $this->assertSame([$png, $large, $plain], $result['files']);
    }

    /**
     * Binary files (runner 0.48.0): in as base64, checked and measured by their bytes; out with their bytes.
     */
    public function test_binary_files(): void {
        $this->resetAfterTest();
        set_config('jobeserver', '', 'tiny_codelab');
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        $context = $this->student_context();
        $type = 'application/octet-stream';
        $out = [
            ['name' => 'a.bin', 'text' => '', 'size' => 2, 'type' => $type, 'data' => 'AAE='],
            ['name' => 'b.bin', 'text' => '', 'size' => 0, 'type' => $type, 'data' => ''],
        ];
        \curl::mock_response(json_encode(['status' => 'ok', 'files' => $out]));
        $run = fn($file) => external_api::clean_returnvalue(
            run::execute_returns(),
            run::execute($context->id, 'c', 'int x;', '', [['name' => 'in.bin', 'encoding' => 'base64'] + $file])
        );
        // 65536 bytes are more than 64 KB in base64.
        $this->assertSame($out, $run(['text' => base64_encode(str_repeat("\0", 65536))])['files']);
        $this->assertSame('toolarge', $run(['text' => base64_encode(str_repeat("\0", 65537))])['status']);
        $this->expectException(\invalid_parameter_exception::class);
        $run(['text' => 'not "base64"']);
    }

    /**
     * A C# program with a database (runner 0.49.0): its SQL goes to the runner, only where the runner gives a database.
     */
    public function test_database_of_a_csharp_program(): void {
        $this->resetAfterTest();
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        set_config('jobeserver', 'http://jobe.example.org', 'tiny_codelab');
        $client = new \tiny_codelab\local\runner_client();
        $sql = 'CREATE TABLE t (id INT);';
        $body = fn($lang, $setup) => json_decode($client->request($lang, 'x', '', [], '', '', $setup)['body'], true);
        $this->assertSame($sql, $body('csharp', $sql)['sqlSetup']);
        $this->assertArrayNotHasKey('sqlSetup', $body('csharp', " \n"));
        $this->assertArrayNotHasKey('sqlSetup', $body('python', $sql));

        $context = $this->student_context();
        $cache = \cache::make('tiny_codelab', 'languages');
        $info = ['ok' => true, 'versions' => ['csharp' => '6.8'], 'error' => '', 'time' => time()];
        $cache->set($client->cache_key(), $info);
        $this->assertSame('nolanguage', run::execute($context->id, 'csharp', 'x', '', [], '', '', $sql)['status']);
        $cache->set($client->cache_key(), $info + ['csharpdb' => true]);
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '1', 'stderr' => '', 'cmpinfo' => '']));
        $this->assertSame('ok', run::execute($context->id, 'csharp', 'x', '', [], '', '', $sql)['status']);
        $this->expectException(\invalid_parameter_exception::class);
        run::execute($context->id, 'csharp', 'x', '', [], '', '', $sql, '[{"sql":"SELECT 1"}]');
    }

    public function test_steps_only_for_sql(): void {
        $this->resetAfterTest();
        $context = $this->student_context();
        $this->expectException(\invalid_parameter_exception::class);
        run::execute($context->id, 'c', 'int x;', '', [], '', '', '', '[{"sql":"SELECT 1"}]');
    }

    public function test_steps_in_the_request_of_the_runner(): void {
        $this->resetAfterTest();
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        $client = new \tiny_codelab\local\runner_client();
        $steps = [
            ['grant' => ['account' => 'ana', 'privileges' => ['SELECT'], 'table' => 'knjiga']],
            ['as' => 'ana', 'sql' => 'SHOW GRANTS'],
        ];
        $body = json_decode($client->request('mysql', '', '', [], '', '', 'CREATE TABLE knjiga (id INT);', $steps)['body'], true);
        $this->assertSame($steps, $body['steps']);
        $this->assertSame('CREATE TABLE knjiga (id INT);', $body['setup']);
        // Without steps nothing of this is sent, and not for another language.
        $body = json_decode($client->request('mysql', 'SELECT 1')['body'], true);
        $this->assertArrayNotHasKey('steps', $body);
        $body = json_decode($client->request('python', 'print(1)', '', [], '', '', 'x', $steps)['body'], true);
        $this->assertArrayNotHasKey('steps', $body);
    }

    public function test_invalid_file_name_refused(): void {
        $this->resetAfterTest();
        $context = $this->student_context();
        $this->expectException(\invalid_parameter_exception::class);
        run::execute($context->id, 'c', 'int x;', '', [['name' => '../etc', 'text' => 'x']]);
    }

    public function test_too_large(): void {
        $this->resetAfterTest();
        $context = $this->student_context();
        $result = run::execute($context->id, 'python', str_repeat('x', 70000), '');
        $this->assertSame('toolarge', $result['status']);
    }

    public function test_unknown_language(): void {
        $this->resetAfterTest();
        $context = $this->student_context();
        $this->expectException(\invalid_parameter_exception::class);
        run::execute($context->id, 'cobol', 'DISPLAY "X".', '');
    }

    public function test_rate_limit(): void {
        $this->resetAfterTest();
        set_config('ratelimit', 2, 'tiny_codelab');
        set_config('jobeserver', '', 'tiny_codelab');
        $context = $this->student_context();
        $this->assertSame('notconfigured', run::execute($context->id, 'c', 'int x;', '')['status']);
        $this->assertSame('notconfigured', run::execute($context->id, 'c', 'int x;', '')['status']);
        $this->assertSame('ratelimit', run::execute($context->id, 'c', 'int x;', '')['status']);

        set_config('ratelimit', 0, 'tiny_codelab');
        $this->assertSame('notconfigured', run::execute($context->id, 'c', 'int x;', '')['status']);
    }

    public function test_guest_cannot_run(): void {
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $this->setGuestUser();
        $this->expectException(\Exception::class);
        run::execute(\context_course::instance($course->id)->id, 'c', 'int x;', '');
    }
}
