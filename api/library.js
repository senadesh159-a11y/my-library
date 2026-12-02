import { del } from '@vercel/blob';
import { requireSession, readIndex, writeIndex, newId } from '../lib/shared.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireSession(req, res)) return;
  if (req.method === 'GET') return res.status(200).json(await readIndex());
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};
  const index = await readIndex();

  if (body.action === 'folder') {
    const type = body.type;
    const name = String(body.name || '').trim().slice(0, 100);
    if (!['subject', 'chapter', 'topic'].includes(type) || !name) return res.status(400).json({ error: 'A valid folder name is required.' });
    let parentId = body.parentId || null;
    if (type === 'subject' && parentId) return res.status(400).json({ error: 'Subjects are top-level.' });
    if (type !== 'subject') {
      const expected = type === 'chapter' ? 'subject' : 'chapter';
      const parent = index.folders.find(f => f.id === parentId && f.type === expected);
      if (!parent) return res.status(400).json({ error: 'Choose the correct parent folder first.' });
    }
    const folder = { id: newId(), type, name, parentId, created: Date.now() };
    index.folders.push(folder);
    await writeIndex(index);
    return res.status(200).json({ folder });
  }

  if (body.action === 'updateFile') {
    const file = index.files.find(f => f.id === body.id);
    if (!file) return res.status(404).json({ error: 'File not found.' });
    if (typeof body.favorite === 'boolean') file.favorite = body.favorite;
    if (typeof body.name === 'string' && body.name.trim()) file.name = body.name.trim().slice(0, 180);
    await writeIndex(index);
    return res.status(200).json({ ok: true });
  }

  if (body.action === 'deleteFile') {
    const at = index.files.findIndex(f => f.id === body.id);
    if (at < 0) return res.status(404).json({ error: 'File not found.' });
    const [file] = index.files.splice(at, 1);
    await del(file.pathname, { access: 'private' });
    await writeIndex(index);
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: 'Unknown action.' });
}
