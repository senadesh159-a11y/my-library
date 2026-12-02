import { get } from '@vercel/blob';
import { requireSession, readIndex } from '../lib/shared.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!requireSession(req, res)) return;
  if (req.method !== 'GET') return res.status(405).end('Method not allowed');
  const id = String(req.query.id || '');
  const index = await readIndex();
  const item = index.files.find(f => f.id === id);
  if (!item) return res.status(404).end('File not found');
  const result = await get(item.pathname, { access: 'private' });
  if (!result || result.statusCode !== 200) return res.status(404).end('File not found');
  const name = String(item.name || 'document').replace(/[\r\n"]/g, '_');
  res.setHeader('Content-Type', item.contentType || result.blob.contentType || 'application/octet-stream');
  res.setHeader('Content-Disposition', "inline; filename*=UTF-8''" + encodeURIComponent(name));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'none');
  if (item.size) res.setHeader('Content-Length', String(item.size));
  result.stream.pipeTo(new WritableStream({
    write(chunk) { res.write(Buffer.from(chunk)); },
    close() { res.end(); },
    abort(error) { res.destroy(error); }
  })).catch(error => res.destroy(error));
}
