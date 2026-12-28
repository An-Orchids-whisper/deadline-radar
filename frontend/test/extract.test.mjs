import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractItems } from '../src/lib/extract.js'

const REF = new Date(2026, 11, 28) // Monday
const due = (text) => extractItems(text, REF).map((i) => i.due)

test('iso, day-first and month-name dates', () => {
  assert.deepEqual(due('Submit by 2027-01-12.'), ['2027-01-12'])
  assert.deepEqual(due('Last date to apply is 12/01/2027.'), ['2027-01-12'])
  assert.deepEqual(due('Fee closes on 5 February 2027 at 11:59 pm.'), ['2027-02-05'])
  assert.deepEqual(due('The interview is on Jan 12, 2027.'), ['2027-01-12'])
})

test('time is picked up with the date', () => {
  const [item] = extractItems('Fee closes on 5 February 2027 at 11:59 pm.', REF)
  assert.equal(item.due_time, '23:59')
})

test('hindi month names and actions', () => {
  const [item] = extractItems('शुल्क जमा करने की अंतिम तिथि 15 जनवरी 2027 है।', REF)
  assert.equal(item.due, '2027-01-15')
  assert.equal(item.action, 'pay')
})

test('a date with no year is the next time it comes round', () => {
  assert.deepEqual(due('Registration closes 3 March.'), ['2027-03-03'])
})

test('relative words and a bare weekday', () => {
  assert.deepEqual(due('Reply by tomorrow.'), ['2026-12-29'])
  assert.deepEqual(due('Upload the documents in 3 days.'), ['2026-12-31'])
  assert.deepEqual(due('Please attend the session on Friday.'), ['2027-01-01'])
})

test('two dates make two items with their own actions', () => {
  const items = extractItems('Apply by 10 January 2027. The interview will be held on 20 January 2027.', REF)
  assert.deepEqual(items.map((i) => i.due), ['2027-01-10', '2027-01-20'])
  assert.deepEqual(items.map((i) => i.action), ['apply', 'attend'])
})

test('empty text and text without dates return nothing', () => {
  assert.deepEqual(extractItems('', REF), [])
  assert.deepEqual(extractItems('Thanks, noted.', REF), [])
})
