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
use tiny_codelab\local\runner_client;
use tiny_codelab\local\runtime;

/**
 * Tests of the measuring service and of the languages it is offered for.
 *
 * @package    tiny_codelab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_codelab\external\measure
 * @covers     \tiny_codelab\local\languages
 * @covers     \tiny_codelab\local\runner_client
 */
final class measure_test extends \advanced_testcase {
    /**
     * A site with a runner that has some languages, and a student in a course, logged in.
     *
     * @param bool $measure whether the runner can measure (0.40.0)
     * @return \context_course
     */
    protected function site(bool $measure = true): \context_course {
        $this->resetAfterTest();
        set_config('cloudkey', '', 'tiny_codelab');
        set_config('runnerurl', 'wss://runner.example.org', 'tiny_codelab');
        set_config('runnersecret', 'my-secret-0123456789', 'tiny_codelab');
        unset_config('languages', 'tiny_codelab');
        \cache::make('tiny_codelab', 'languages')->set((new runner_client())->cache_key(), [
            'ok' => true, 'versions' => ['cpp' => '13.3.0', 'java' => '21', 'mysql' => '', 'web' => ''], 'error' => '',
            'time' => time(),
        ] + ($measure ? ['measure' => true] : []));
        $course = $this->getDataGenerator()->create_course();
        $this->setUser($this->getDataGenerator()->create_and_enrol($course, 'student'));
        return \context_course::instance($course->id);
    }

    /**
     * Measure.
     *
     * @param \context $context
     * @param string $lang
     * @param int[] $sizes
     * @param string $template
     * @return array
     */
    protected function measure(\context $context, string $lang, array $sizes, string $template = '{n}'): array {
        return external_api::clean_returnvalue(
            measure::execute_returns(),
            measure::execute($context->id, $lang, 'int main() {}', $template, $sizes)
        );
    }

    public function test_languages(): void {
        $this->site();
        // Neither SQL nor the tests of web pages.
        $this->assertSame(['cpp', 'java'], languages::measurable());
        $this->assertSame(['cpp', 'java'], runtime::config()['measure']);
        set_config('languages', 'java,python', 'tiny_codelab');
        $this->assertSame(['java'], languages::measurable());
        set_config('runnerurl', '', 'tiny_codelab');
        $this->assertSame([], languages::measurable());
    }

    public function test_health_tells_whether_the_runner_measures(): void {
        $this->site();
        \curl::mock_response(json_encode(['ok' => true, 'languages' => ['c'], 'measure' => true]));
        $this->assertTrue((new runner_client())->languages()['measure']);
        \curl::mock_response(json_encode(['ok' => true, 'languages' => ['c']]));
        $this->assertArrayNotHasKey('measure', (new runner_client())->languages());
    }

    public function test_older_runner(): void {
        $context = $this->site(false);
        $this->assertSame([], languages::measurable());
        $this->assertSame('nolanguage', $this->measure($context, 'cpp', [1])['status']);
        // A runner changed for an older one meanwhile: it runs the program once, without points.
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '', 'stderr' => '', 'cmpinfo' => '', 'time' => 0.1]));
        $result = (new runner_client())->measure('cpp', 'int main() {}', '{n}', [1]);
        $this->assertSame('error', $result['status']);
        $this->assertStringContainsString('0.40.0', $result['message']);
    }

    public function test_points(): void {
        $context = $this->site();
        \curl::mock_response(json_encode(['status' => 'ok', 'stdout' => '', 'stderr' => '', 'cmpinfo' => '', 'points' => [
            ['n' => 10, 'status' => 'ok', 'time' => 0.0123],
            ['n' => 20, 'status' => 'runtime', 'stderr' => 'Segmentation fault'],
            ['n' => 30, 'status' => 'skipped'],
        ]]));
        $result = $this->measure($context, 'cpp', [10, 20, 30]);
        $this->assertSame('ok', $result['status']);
        $this->assertEquals([
            ['n' => 10, 'status' => 'ok', 'time' => 0.0123],
            ['n' => 20, 'status' => 'runtime', 'message' => 'Segmentation fault'],
            ['n' => 30, 'status' => 'skipped'],
        ], $result['points']);

        \curl::mock_response(json_encode(['status' => 'compile', 'stderr' => '', 'cmpinfo' => 'prog.cpp:1: error']));
        $result = $this->measure($context, 'cpp', [10]);
        $this->assertSame(['compile', 'prog.cpp:1: error', []], [$result['status'], $result['message'], $result['points']]);
    }

    public function test_limits(): void {
        $context = $this->site();
        $this->assertSame('nolanguage', $this->measure($context, 'mysql', [1])['status']);
        $this->assertSame('toolarge', $this->measure($context, 'cpp', [1], str_repeat('x', 2001))['status']);
        // A measuring counts as one run.
        set_config('ratelimit', 1, 'tiny_codelab');
        \curl::mock_response(json_encode(['status' => 'ok', 'points' => []]));
        $this->assertSame('ok', $this->measure($context, 'cpp', [1])['status']);
        $this->assertSame('ratelimit', $this->measure($context, 'cpp', [1])['status']);
        foreach ([[], [0], [measure::MAX_N + 1], range(1, 13)] as $sizes) {
            try {
                $this->measure($context, 'cpp', $sizes);
                $this->fail('Sizes that are not valid were taken: ' . json_encode($sizes));
            } catch (\invalid_parameter_exception $e) {
                $this->assertStringContainsString('Invalid sizes', $e->debuginfo ?? $e->getMessage());
            }
        }
    }

    public function test_capability(): void {
        $context = $this->site();
        $this->setGuestUser();
        $this->expectException(\moodle_exception::class);
        $this->measure($context, 'cpp', [1]);
    }
}
