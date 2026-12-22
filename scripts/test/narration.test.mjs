// The audio renderers split each narration script into request-sized chunks. Every word of the script
// must land in a chunk: a sentence that ends with a closing quotation mark is still a sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chunkText, splitSentences, loadNarration } from '../lib/narration.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const words = (s) => s.split(/\s+/).filter(Boolean);

test('a sentence that ends inside quotation marks is kept', () => {
  const p = 'The court said "the cuffs stayed on." Then it stopped. "Effectively zero," it added.';
  assert.deepEqual(splitSentences(p), ['The court said "the cuffs stayed on."', 'Then it stopped.', '"Effectively zero," it added.']);
});

test('chunking a long paragraph loses no words', () => {
  const sentence = 'The deputies "had by this point dissipated" their reason, the court said, and "the interest was effectively zero." ';
  const p = sentence.repeat(60).trim();
  const chunks = chunkText(p, 500);
  assert.ok(chunks.length > 1);
  assert.deepEqual(words(chunks.join(' ')), words(p));
  for (const c of chunks) assert.ok(c.length <= 500 || splitSentences(c).length === 1, 'a chunk is over the limit and holds more than one sentence');
});

test('every narration script survives chunking at the renderer limit', () => {
  const dir = resolve(root, 'content/narration');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.txt'))) {
    const id = f.replace(/\.txt$/, '');
    const { text } = loadNarration(root, id, 'brief');
    const chunks = chunkText(text, 2500);
    assert.deepEqual(words(chunks.join(' ')), words(text), `${id}: words lost in chunking`);
  }
});
