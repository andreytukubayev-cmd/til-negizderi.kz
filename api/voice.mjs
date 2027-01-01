// api/voice.mjs — озвучивает фразу, для которой нет готовой записи в audio/.
// Голос работает прямо здесь (Piper, модели в voices/), платных сервисов и ключей нет.
// Ответ хранится в кэше Vercel, поэтому повторное прослушивание сервер не нагружает.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ESpeak from 'espeak-ng';
import * as ort from 'onnxruntime-web/wasm';
import { identify, sameSite, take, usedInMonth } from './_lib.mjs';

// m и f говорят по-казахски, r и w по-русски. Женского русского голоса с подходящей лицензией и размером нет,
// поэтому w это тот же диктор с поднятым тоном: говорит медленнее, а проигрывается быстрее
const VOICES = {
  m: { model: 'm', lang: 'kk', rate: 16000, pace: 1.1 },
  f: { model: 'f', lang: 'kk', rate: 16000, pace: 1.1 },
  r: { model: 'r', lang: 'ru', rate: 22050, pace: 1 },
  w: { model: 'r', lang: 'ru', rate: 28665, pace: 1.3 }
};
const MAX_TEXT = 160;
const PERSON_LIMIT = 200;   // новых фраз в сутки на человека или адрес
// Фраза занимает процессор примерно на 2,5 секунды, бесплатно даётся 4 часа за 30 дней, это около 5700 фраз.
// Если их превысить, Vercel остановит весь сайт, поэтому держим запас. На платном тарифе границы можно поднять
const SITE_LIMIT = Number(process.env.VOICE_DAILY_LIMIT) || 400;
const MONTH_LIMIT = Number(process.env.VOICE_MONTH_LIMIT) || 3500;
const file = name => join(process.cwd(), 'voices', name);

ort.env.wasm.numThreads = 1;
const models = {};
const model = voice => models[voice] ||= readFile(file(`${voice}.onnx`)).then(b => ort.InferenceSession.create(voice === 'r' ? Buffer.concat([b, withLengths]) : b)).catch(e => { delete models[voice]; throw e; });
let table;

// Русский диктор глотает первый согласный («что» звучит как «то»), поэтому сначала говорит «да...», и это отрезается.
// Где начинается нужное слово, знает сама модель: дописываем длительности звуков в список её ответов
const LEAD = 'dˈa... ', LENGTHS = '/Ceil_output_0';
const withLengths = Buffer.concat([Buffer.from([0x3a, 18, 0x62, 16, 0x0a, 14]), Buffer.from(LENGTHS)]);

async function phonemes(text, lang) {
  const espeak = await ESpeak({ arguments: ['--phonout', 'out', '-b', '1', '--ipa', '-q', '-v', lang, '--', text] });
  return espeak.FS.readFile('out', { encoding: 'utf8' }).trim();
}

// Одно предложение или его часть до знака препинания
async function speak(part, mark, session, { lang, pace }) {
  const { ids } = table;
  const line = [...ids['^'], ...ids._], ru = lang === 'ru';
  if (ru) for (const c of LEAD) line.push(...ids[c], ...ids._);
  const start = line.length;
  for (const c of ((await phonemes(part, lang)).replace(/\s+/g, ' ') + mark).normalize('NFD')) if (ids[c]) line.push(...ids[c], ...ids._);
  line.push(...ids.$);
  const long = list => BigInt64Array.from(list, BigInt);
  const out = await session.run({
    input: new ort.Tensor('int64', long(line), [1, line.length]),
    input_lengths: new ort.Tensor('int64', long([line.length]), [1]),
    scales: new ort.Tensor('float32', Float32Array.of(0.5, pace, 0.6), [3])
  });
  if (!ru) return out.output.data;
  const before = out[LENGTHS].data.slice(0, start).reduce((n, v) => n + v, 0);
  const sound = out.output.data.slice(Math.max(0, before * 256 - 660));
  for (let i = 0; i < 440; i++) sound[i] *= i / 440;
  return sound;
}

export async function synthesize(text, voice) {
  table ||= JSON.parse(await readFile(file('phonemes.json'), 'utf8'));
  const { rate, model: name } = VOICES[voice], session = await model(name), parts = [], pause = new Float32Array(Math.round(rate * 0.22));
  for (const [, words, mark] of text.matchAll(/([^.,!?;:…]+)([.,!?;:…]*)/g)) {
    if (/[\p{L}\d]/u.test(words)) parts.push(...(parts.length ? [pause] : []), await speak(words.trim(), /^[.!?,;:]/.test(mark) ? mark[0] : '.', session, VOICES[voice]));
  }
  const length = parts.reduce((n, p) => n + p.length, 0), edge = Math.round(rate * 0.08);
  let peak = 0.01;
  for (const p of parts) for (const v of p) peak = Math.max(peak, Math.abs(v));
  const wav = Buffer.alloc(44 + (length + edge * 2) * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  let at = 44 + edge * 2;
  for (const p of parts) for (const v of p) at = wav.writeInt16LE(Math.round(v / peak * 27800), at);
  return wav;
}

export default async function handler(req, res) {
  const fail = (status, error) => { res.setHeader('Cache-Control', 'no-store'); return res.status(status).json({ error }); };
  if (req.method !== 'GET') return fail(405, 'Method not allowed');
  if (!sameSite(req) || !(req.headers['sec-fetch-site'] || req.headers.referer)) return fail(403, 'Запрос с другого сайта');
  const text = String(req.query.t || '').replace(/\s+/g, ' ').trim(), voice = Object.hasOwn(VOICES, req.query.v) ? req.query.v : 'm';
  if (!text || text.length > MAX_TEXT || !/\p{Script=Cyrillic}/u.test(text)) return fail(400, 'Нужна фраза на казахском или русском');
  if (await usedInMonth('voice:all') >= MONTH_LIMIT) return fail(429, 'В этом месяце озвучка новых фраз закончилась');
  const who = await identify(req);
  if (!await take(`voice:${who.key}`, PERSON_LIMIT) || !await take('voice:all', SITE_LIMIT)) return fail(429, 'На сегодня озвучка новых фраз закончилась');
  try {
    const wav = await synthesize(text, voice);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    return res.status(200).send(wav);
  } catch (e) {
    console.error('Озвучка:', e.message);
    return fail(500, 'Озвучка временно недоступна');
  }
}
