import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { get, put } from '@vercel/blob';

const COOKIE = 'ml_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.MY_LIBRARY_ACCESS_CODE;
  if (!value) throw new Error('Shared access code is not configured.');
  return value;
}
function sign(payload) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}
export function validSession(req) {
  try {
    const raw = req.headers.cookie || '';
    const match = raw.split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
    if (!match) return false;
    const token = decodeURIComponent(match.slice(COOKIE.length + 1));
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
    const expires = Number(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number.isFinite(expires) && expires > Date.now();
  } catch { return false; }
}
export function setSession(res) {
  const payload = Buffer.from(String(Date.now() + SESSION_MS)).toString('base64url');
  const token = payload + '.' + sign(payload);
  res.setHeader('Set-Cookie', COOKIE + '=' + encodeURIComponent(token) + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800');
}
export function clearSession(res) {
  res.setHeader('Set-Cookie', COOKIE + '=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
}
export function codeMatches(input) {
  try {
    const a = Buffer.from(String(input || ''));
    const b = Buffer.from(secret());
    return a.length === b.length && timingSafeEqual(a, b);
  } catch { return false; }
}
export function requireSession(req, res) {
  if (validSession(req)) return true;
  res.status(401).json({ error: 'Please enter the shared access code again.' });
  return false;
}
export async function readIndex() {
  const result = await get('library/index.json', { access: 'private' });
  if (!result || result.statusCode !== 200) return { folders: [], files: [] };
  try {
    const parsed = JSON.parse(await new Response(result.stream).text());
    return { folders: Array.isArray(parsed.folders) ? parsed.folders : [], files: Array.isArray(parsed.files) ? parsed.files : [] };
  } catch { return { folders: [], files: [] }; }
}
export async function writeIndex(index) {
  await put('library/index.json', JSON.stringify(index), {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
    addRandomSuffix: false,
    cacheControlMaxAge: 0
  });
}
export const newId = () => randomUUID();
