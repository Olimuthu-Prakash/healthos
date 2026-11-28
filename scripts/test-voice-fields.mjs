import assert from 'node:assert/strict'
import { insertTranscriptAtSelection } from '../src/services/voiceService.js'

assert.equal(
  insertTranscriptAtSelection('Ask doctor about', 'shoulder pain', 17, 17),
  'Ask doctor about shoulder pain',
  'Speech at the end should append without losing prior text',
)
assert.equal(
  insertTranscriptAtSelection('neck pain details', 'shoulder and arm pain', 4, 9),
  'neck shoulder and arm pain details',
  'Speech should replace only the selected text',
)
assert.equal(
  insertTranscriptAtSelection('doctor:  next visit', 'Dr. Meera', 8, 8),
  'doctor: Dr. Meera next visit',
  'Speech at the cursor should preserve text on both sides',
)
assert.equal(
  insertTranscriptAtSelection('', 'Tamil voice note', 0, 0),
  'Tamil voice note',
  'Speech should work in an empty field',
)
assert.equal(
  insertTranscriptAtSelection('keep this', '   ', 9, 9),
  'keep this',
  'Empty speech results should not change the field',
)
console.log('Voice field insertion tests passed: append, cursor insertion, selection replacement and text preservation.')
