'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { listTools } = require('./src/registry');
const { evaluateAction } = require('./src/policy');
const { validateEvidenceRecord } = require('./src/evidence');

function usage() {
  console.log('QQQ Operations Toolkit (offline prototype)');
  console.log('  node tools/qqq-ops-toolkit/cli.js list');
  console.log('  node tools/qqq-ops-toolkit/cli.js policy-check \'{"operation":"analyze","mode":"read_only","network":false}\'');
  console.log('  node tools/qqq-ops-toolkit/cli.js validate-evidence <json-file>');
}

function main(argv) {
  const [command, arg] = argv;
  if (command === 'list') {
    console.log(JSON.stringify(listTools(), null, 2));
    return 0;
  }
  if (command === 'policy-check') {
    if (!arg) { usage(); return 2; }
    let request;
    try { request = JSON.parse(arg); } catch { console.error('Input must be valid JSON.'); return 2; }
    const result = evaluateAction(request);
    console.log(JSON.stringify(result, null, 2));
    return result.allowed ? 0 : 3;
  }
  if (command === 'validate-evidence') {
    if (!arg) { usage(); return 2; }
    const file = path.resolve(process.cwd(), arg);
    let record;
    try { record = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (error) { console.error('Unable to read valid JSON:', error.message); return 2; }
    const result = validateEvidenceRecord(record);
    console.log(JSON.stringify(result, null, 2));
    return result.valid ? 0 : 4;
  }
  usage();
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main };
