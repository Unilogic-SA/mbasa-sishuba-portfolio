import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LOCK_MS,
  MAX_ATTEMPTS,
  nextAttempt,
  visitorOf,
} from '../src/attempts.ts'

test('attempts run out, then come back after the wait', () => {
  let last
  for (let i = 0; i < MAX_ATTEMPTS; i++) last = nextAttempt(last, 1000)
  assert.equal(last.count, MAX_ATTEMPTS)
  assert.equal(nextAttempt(last, 1000), null)
  assert.equal(nextAttempt(last, 999 + LOCK_MS), null)
  assert.equal(nextAttempt(last, 1000 + LOCK_MS).count, 1)
})

test('one IPv6 connection counts as one visitor', () => {
  const home = visitorOf('2001:db8:1:2::1')
  assert.equal(visitorOf('2001:0DB8:0001:0002:aaaa:bbbb:cccc:dddd'), home)
  assert.equal(visitorOf('2001:db8:1:2:3::'), home)
  assert.notEqual(visitorOf('2001:db8:1:3::1'), home)
  assert.equal(visitorOf('2001:db8::1'), '2001:db8:0:0')
})

test('IPv4 visitors count one by one', () => {
  assert.equal(visitorOf('203.0.113.7'), '203.0.113.7')
  assert.equal(visitorOf('::ffff:203.0.113.7'), '::ffff:203.0.113.7')
  assert.equal(visitorOf('local'), 'local')
})
