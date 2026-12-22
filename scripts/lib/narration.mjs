// Shared text preparation for the audio renderers: load the brief and its narration script, apply
// the spoken spellings from content/pronunciations.json, and split the text into request-sized chunks
// at paragraph boundaries (falling back to sentence boundaries for an oversized paragraph).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * kind is 'brief' (default: content/briefs/<id>.json with content/narration/<id>.txt) or 'case'
 * (a Case library teaching brief: content/cases/<id>.json with content/narration/cases/<id>.txt).
 */
export function loadNarration(root, id, kind = 'brief') {
  const jsonDir = kind === 'case' ? 'content/cases' : 'content/briefs';
  const textDir = kind === 'case' ? 'content/narration/cases' : 'content/narration';
  const brief = JSON.parse(readFileSync(resolve(root, jsonDir, `${id}.json`), 'utf8'));
  const pronunciations = JSON.parse(readFileSync(resolve(root, 'content/pronunciations.json'), 'utf8'));
  let text = readFileSync(resolve(root, textDir, `${id}.txt`), 'utf8').trim();
  for (const [written, spoken] of Object.entries(pronunciations)) {
    if (written.startsWith('_')) continue;
    text = text.replace(new RegExp(`\\b${escapeRegExp(written)}\\b`, 'g'), spoken);
  }
  return { brief, text };
}

/**
 * Split a paragraph into sentences. A sentence ends at a period, question mark, or exclamation mark,
 * followed by any closing quotation marks or brackets, then whitespace or the end of the paragraph.
 * Every character of the paragraph lands in exactly one sentence, so nothing a court said is dropped
 * because it sat inside quotation marks.
 */
export function splitSentences(p) {
  const out = [];
  const re = /[.!?]+["'\u201d\u2019)\]]*(?=\s|$)/g;
  let last = 0;
  let m;
  while ((m = re.exec(p)) !== null) {
    const end = m.index + m[0].length;
    const s = p.slice(last, end).trim();
    if (s) out.push(s);
    last = end;
  }
  const rest = p.slice(last).trim();
  if (rest) out.push(rest);
  return out;
}

export function chunkText(text, limit) {
  const chunks = [];
  let cur = '';
  for (const p of text.split(/\n\s*\n/)) {
    if (p.length > limit) {
      for (const sentence of splitSentences(p)) {
        if (cur && (cur + ' ' + sentence).length > limit) { chunks.push(cur.trim()); cur = sentence; } else cur = cur ? cur + ' ' + sentence : sentence;
      }
      continue;
    }
    if (cur && (cur + '\n\n' + p).length > limit) { chunks.push(cur.trim()); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}
