import { handleCardBuilderGalleryRequest } from '../scripts/mtgcardbuilder-proxy-handler.mjs';

export default async function handler(req, res) {
  const result = await handleCardBuilderGalleryRequest(req.url ?? '');

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(result.status).json(result.body);
}
