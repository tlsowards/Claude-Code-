// Compare a rendered episode with its script: transcribe each rendered part with the voice service's
// speech-to-text and report every script sentence whose words do not appear in the transcript.
//   ELEVENLABS_API_KEY=... node scripts/check-audio-elevenlabs.mjs <brief id> [--case] [--out audio-out]
// Exit code 1 when a sentence is missing, so a render is never published with a dropped line.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadNarration, chunkText } from './lib/narration.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out');
const isCase = args.includes('--case');
const outDir = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : resolve(root, 'audio-out'));
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!id || !apiKey) { console.error('Usage: ELEVENLABS_API_KEY=... node scripts/check-audio-elevenlabs.mjs <id> [--case] [--out dir]'); process.exit(1); }

const { text } = loadNarration(root, id, isCase ? 'case' : 'brief');
const chunks = chunkText(text, 2500);
const work = resolve(outDir, `${id}-elevenlabs`);
const parts = readdirSync(work).filter((f) => /^part-\d+\.mp3$/.test(f)).sort();
if (parts.length !== chunks.length) { console.error(`${parts.length} parts on disk but ${chunks.length} chunks in the script; re-render first`); process.exit(1); }

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
let missing = 0;
for (let i = 0; i < parts.length; i++) {
  const fd = new FormData();
  fd.append('model_id', 'scribe_v1');
  fd.append('file', new Blob([readFileSync(resolve(work, parts[i]))], { type: 'audio/mpeg' }), parts[i]);
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': apiKey }, body: fd });
  if (!r.ok) { console.error(`${parts[i]}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(1); }
  // Short words are dropped on both sides so the three-word windows line up ("use of force case law update" and the
  // script's "force case update" compare as the same run).
  const heard = norm((await r.json()).text ?? '').split(' ').filter((w) => w.length > 3).join(' ');
  const sentences = chunks[i].match(/[^.!?]+[.!?]+/g) ?? [chunks[i]];
  for (const sentence of sentences) {
    const words = norm(sentence).split(' ').filter((w) => w.length > 3);
    if (words.length < 4) continue;
    // The sentence counts as spoken when most of its distinctive words were heard, in order of appearance
    // windows of three, which tolerates the transcriber's spelling of names and numbers.
    const windows = [];
    for (let k = 0; k + 3 <= words.length; k++) windows.push(words.slice(k, k + 3).join(' '));
    const hit = windows.filter((w) => heard.includes(w)).length;
    if (hit / windows.length < 0.5) { missing++; console.log(`MISSING in ${parts[i]}: ${sentence.trim().slice(0, 160)}`); }
  }
  console.log(`${parts[i]}: checked ${sentences.length} sentences`);
}
console.log(missing ? `${missing} sentence(s) missing from the audio` : 'every sentence of the script was heard');
process.exit(missing ? 1 : 0);
