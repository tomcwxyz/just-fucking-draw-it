import fs from 'node:fs';
import assert from 'node:assert/strict';
import { encodeStrip, decodeStrip } from '../src/share.js';
import { normaliseStrip } from '../src/model.js';

const template = JSON.parse(fs.readFileSync(new URL('../src/templates/01-colleague.json', import.meta.url), 'utf8'));
const hash = await encodeStrip(template.strip);
const decoded = await decodeStrip(hash);
assert.ok(hash.startsWith('#s1:'));
assert.deepEqual(decoded, normaliseStrip(template.strip));
console.log(`share codec ok (${hash.length} characters)`);