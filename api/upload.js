import { handleUpload } from '@vercel/blob/client';
import { validSession, readIndex, writeIndex, newId } from '../lib/shared.js';

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const result = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!validSession(req)) throw new Error('Access denied. Enter the shared code again.');
        if (!pathname.startsWith('library/files/') || pathname.includes('..')) throw new Error('Invalid upload path.');
        const data = JSON.parse(clientPayload || '{}');
        const index = await readIndex();
        if (data.folderId && !index.folders.some(f => f.id === data.folderId)) throw new Error('That folder no longer exists.');
        return {
          access: 'private',
          addRandomSuffix: true,
          allowedContentTypes: [
            'application/pdf', 'text/plain', 'text/markdown',
            'image/jpeg', 'image/png', 'image/webp', 'image/gif',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          ],
          tokenPayload: JSON.stringify({
            folderId: data.folderId || null,
            name: String(data.name || 'Untitled file').slice(0, 180),
            kind: data.kind === 'note' ? 'note' : 'document'
          })
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const data = JSON.parse(tokenPayload || '{}');
        const index = await readIndex();
        index.files.unshift({
          id: newId(),
          pathname: blob.pathname,
          name: data.name || blob.pathname.split('/').pop(),
          contentType: blob.contentType || 'application/octet-stream',
          size: blob.size || 0,
          folderId: data.folderId || null,
          kind: data.kind || 'document',
          uploadedAt: Date.now(),
          favorite: false
        });
        await writeIndex(index);
      }
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Upload failed.' });
  }
}
