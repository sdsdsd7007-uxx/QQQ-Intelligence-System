'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidTimestamp,
  segmentSentences,
  normalizeConversation,
  toJsonl
} = require('../src/conversation-archive-engine');

test('segments Arabic and English sentences without rewriting text', () => {
  const text = 'مرحباً. هذه جملة ثانية؟\nFinal sentence!';
  const spans = segmentSentences(text);
  assert.deepEqual(spans.map(item => item.text), [
    'مرحباً.',
    'هذه جملة ثانية؟',
    'Final sentence!'
  ]);
  for (const span of spans) assert.equal(text.slice(span.start_offset, span.end_offset), span.text);
});

test('does not split decimal numbers', () => {
  assert.deepEqual(segmentSentences('Value is 3.14. Done.').map(x => x.text), [
    'Value is 3.14.',
    'Done.'
  ]);
});

test('normalizes source timestamps and preserves original message text', () => {
  const archive = normalizeConversation({
    conversation_id: 'c-1',
    source: 'user-upload',
    exported_at: '2026-12-08T10:00:00+03:00',
    messages: [{
      message_id: 'm-1',
      role: 'user',
      created_at: '2026-12-08T09:00:00+03:00',
      text: 'First. Second؟'
    }]
  });
  assert.equal(archive.messages[0].created_at, '2026-12-08T06:00:00.000Z');
  assert.equal(archive.messages[0].source_text, 'First. Second؟');
  assert.equal(archive.sentences.length, 2);
  assert.equal(archive.integrity.sentence_text_is_source_slice, true);
});

test('keeps missing or invalid timestamps unknown', () => {
  assert.equal(isValidTimestamp('not-a-time'), false);
  const archive = normalizeConversation({
    conversation_id: 'c-2',
    source: 'manual-import',
    messages: [{ role: 'assistant', text: 'No source timestamp.' }]
  });
  assert.equal(archive.messages[0].created_at, null);
  assert.equal(archive.messages[0].timestamp_status, 'UNKNOWN');
});

test('rejects duplicate message identifiers', () => {
  assert.throws(() => normalizeConversation({
    conversation_id: 'c-3',
    source: 'test',
    messages: [
      { message_id: 'same', role: 'user', text: 'A.' },
      { message_id: 'same', role: 'assistant', text: 'B.' }
    ]
  }), /Duplicate message_id/);
});

test('produces JSONL containing both message and sentence records', () => {
  const archive = normalizeConversation({
    conversation_id: 'c-4',
    source: 'test',
    messages: [{ message_id: 'm-4', role: 'user', text: 'One. Two.' }]
  });
  const lines = toJsonl(archive).split('\n').map(JSON.parse);
  assert.equal(lines.length, 3);
  assert.equal(lines[0].record_type, 'message');
  assert.equal(lines[1].record_type, 'sentence');
  assert.equal(lines[2].record_type, 'sentence');
});

test('sentence identifiers are deterministic', () => {
  const input = {
    conversation_id: 'c-5',
    source: 'test',
    messages: [{ message_id: 'm-5', role: 'user', text: 'Stable ID.' }]
  };
  assert.equal(
    normalizeConversation(input).sentences[0].sentence_id,
    normalizeConversation(input).sentences[0].sentence_id
  );
});
