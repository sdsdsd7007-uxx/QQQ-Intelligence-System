'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowDir = path.resolve(__dirname, '..', '.github', 'workflows');

test('every third-party GitHub Action is pinned to a full commit SHA', () => {
  const files = fs.readdirSync(workflowDir).filter(name => name.endsWith('.yml') || name.endsWith('.yaml'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const content = fs.readFileSync(path.join(workflowDir, file), 'utf8');
    const usesLines = content.split(/\r?\n/).filter(line => /^\s*uses:\s*/.test(line));
    for (const line of usesLines) {
      assert.match(line, /uses:\s*[^\s]+@[a-f0-9]{40}\s*$/i, file + ': unpinned action: ' + line.trim());
    }
  }
});

test('workflow files do not request broad write-all permissions or pull_request_target', () => {
  const files = fs.readdirSync(workflowDir).filter(name => name.endsWith('.yml') || name.endsWith('.yaml'));
  for (const file of files) {
    const content = fs.readFileSync(path.join(workflowDir, file), 'utf8');
    assert.doesNotMatch(content, /permissions:\s*write-all/i, file);
    assert.doesNotMatch(content, /pull_request_target:/i, file);
    assert.match(content, /permissions:\s*\n\s+contents:\s+read/i, file + ': expected read-only contents permission');
  }
});
