'use strict';

const { createHash } = require('node:crypto');

const ROLES = new Set(['user', 'assistant', 'system', 'tool', 'unknown']);

function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function isValidTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
}

/**
 * Split text into sentence spans without rewriting the source.
 * Offsets are JavaScript UTF-16 offsets into the original message text.
 * Delimiters are retained in each sentence. Whitespace between sentences
 * is excluded from sentence text but remains intact in source_text.
 */
function segmentSentences(sourceText) {
  if (typeof sourceText !== 'string') throw new TypeError('sourceText must be a string.');
  const spans = [];
  let start = 0;

  function addSpan(end) {
    let left = start;
    let right = end;
    while (left < right && /\s/u.test(sourceText[left])) left += 1;
    while (right > left && /\s/u.test(sourceText[right - 1])) right -= 1;
    if (right > left) {
      spans.push(Object.freeze({
        start_offset: left,
        end_offset: right,
        text: sourceText.slice(left, right)
      }));
    }
  }

  for (let i = 0; i < sourceText.length; i += 1) {
    const char = sourceText[i];
    const isLineBreak = char === '\n' || char === '\r';
    const isSentenceMark = '.!?؟۔'.includes(char);
    if (!isLineBreak && !isSentenceMark) continue;

    // Avoid splitting decimal numbers such as 3.14.
    if (char === '.' && /\d/u.test(sourceText[i - 1] || '') && /\d/u.test(sourceText[i + 1] || '')) continue;

    let end = i + 1;
    if (isSentenceMark) {
      while (end < sourceText.length && '"\u2019\u201d)\]}'.includes(sourceText[end])) end += 1;
      if (end < sourceText.length && !/\s/u.test(sourceText[end])) continue;
    }
    addSpan(end);
    start = end;
    while (start < sourceText.length && /\s/u.test(sourceText[start])) start += 1;
    i = start - 1;
  }
  addSpan(sourceText.length);
  return Object.freeze(spans);
}

function normalizeConversation(conversation) {
  if (!conversation || typeof conversation !== 'object' || Array.isArray(conversation)) {
    throw new TypeError('conversation must be an object.');
  }
  const { conversation_id, source, exported_at, messages } = conversation;
  if (typeof conversation_id !== 'string' || !conversation_id.trim()) throw new TypeError('conversation_id is required.');
  if (typeof source !== 'string' || !source.trim()) throw new TypeError('source is required.');
  if (!Array.isArray(messages)) throw new TypeError('messages must be an array.');

  const exportTimestampValid = isValidTimestamp(exported_at);
  const messageIds = new Set();
  const normalizedMessages = [];
  const sentenceRecords = [];

  for (let messageIndex = 0; messageIndex < messages.length; messageIndex += 1) {
    const message = messages[messageIndex];
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      throw new TypeError('Each message must be an object.');
    }
    const messageId = typeof message.message_id === 'string' && message.message_id.trim()
      ? message.message_id
      : 'msg-' + String(messageIndex + 1).padStart(6, '0');
    if (messageIds.has(messageId)) throw new Error('Duplicate message_id: ' + messageId);
    messageIds.add(messageId);
    if (typeof message.text !== 'string') throw new TypeError('Message text must be a string: ' + messageId);

    const role = ROLES.has(message.role) ? message.role : 'unknown';
    const timestampValid = isValidTimestamp(message.created_at);
    const messageRecord = Object.freeze({
      record_type: 'message',
      conversation_id,
      message_id: messageId,
      source,
      role,
      created_at: timestampValid ? new Date(message.created_at).toISOString() : null,
      timestamp_status: timestampValid ? 'SOURCE_TIMESTAMP' : 'UNKNOWN',
      exported_at: exportTimestampValid ? new Date(exported_at).toISOString() : null,
      sequence: messageIndex,
      source_text: message.text,
      source_text_sha256: sha256(message.text)
    });
    normalizedMessages.push(messageRecord);

    const spans = segmentSentences(message.text);
    spans.forEach((span, sentenceIndex) => {
      const sentenceText = span.text;
      const sentenceId = sha256([
        conversation_id, messageId, String(span.start_offset), String(span.end_offset), sentenceText
      ].join('\u001f'));
      sentenceRecords.push(Object.freeze({
        record_type: 'sentence',
        sentence_id: sentenceId,
        conversation_id,
        message_id: messageId,
        source,
        role,
        created_at: messageRecord.created_at,
        timestamp_status: messageRecord.timestamp_status,
        sequence: messageIndex,
        sentence_index: sentenceIndex,
        start_offset: span.start_offset,
        end_offset: span.end_offset,
        text: sentenceText,
        text_sha256: sha256(sentenceText),
        source_text_sha256: messageRecord.source_text_sha256
      }));
    });
  }

  return Object.freeze({
    archive_version: '1.0.0',
    conversation: Object.freeze({
      conversation_id,
      source,
      exported_at: exportTimestampValid ? new Date(exported_at).toISOString() : null,
      message_count: normalizedMessages.length,
      sentence_count: sentenceRecords.length
    }),
    messages: Object.freeze(normalizedMessages),
    sentences: Object.freeze(sentenceRecords),
    integrity: Object.freeze({
      algorithm: 'SHA-256',
      source_messages_preserved: true,
      sentence_text_is_source_slice: sentenceRecords.every(sentence => {
        const parent = normalizedMessages.find(message => message.message_id === sentence.message_id);
        return !!parent && parent.source_text.slice(sentence.start_offset, sentence.end_offset) === sentence.text;
      })
    })
  });
}

function toJsonl(archive) {
  if (!archive || !Array.isArray(archive.messages) || !Array.isArray(archive.sentences)) {
    throw new TypeError('A normalized archive is required.');
  }
  return [...archive.messages, ...archive.sentences].map(record => JSON.stringify(record)).join('\n');
}

module.exports = { isValidTimestamp, segmentSentences, normalizeConversation, toJsonl };
