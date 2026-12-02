import { codeMatches, setSession, clearSession } from '../lib/shared.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'DELETE') {
    clearSession(res);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!codeMatches(req.body?.code)) return res.status(401).json({ error: 'That access code is not correct.' });
  setSession(res);
  return res.status(200).json({ ok: true });
}
