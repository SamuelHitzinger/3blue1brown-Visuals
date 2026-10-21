import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute } from '../src/useRoute.ts'

test('paths map to pages, keeping legacy plan links and tolerating malformed lesson ids', () => {
  assert.deepEqual(parseRoute('/'), { page: 'workspace' })
  assert.deepEqual(parseRoute('/unknown'), { page: 'workspace' })
  assert.deepEqual(parseRoute('/library'), { page: 'library' })
  assert.deepEqual(parseRoute('/settings'), { page: 'settings' })
  assert.deepEqual(parseRoute('/courses'), { page: 'courses', courseId: undefined })
  assert.deepEqual(parseRoute('/courses/analysis'), { page: 'courses', courseId: 'analysis' })
  assert.deepEqual(parseRoute('/plan/physik'), { page: 'courses', courseId: 'physik' })
  assert.deepEqual(parseRoute('/coursework'), { page: 'workspace' })
  assert.deepEqual(parseRoute('/watch/a%20b'), { page: 'watch', lessonId: 'a b' })
  assert.deepEqual(parseRoute('/watch/%E0'), { page: 'watch', lessonId: '%E0' })
})
