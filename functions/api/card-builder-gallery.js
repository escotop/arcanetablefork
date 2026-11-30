import { handleCardBuilderGalleryRequest } from '../../scripts/mtgcardbuilder-proxy-handler.mjs';
import { jsonResponse } from '../_proxy-response.js';

export async function onRequest(context) {
  const result = await handleCardBuilderGalleryRequest(context.request.url);
  return jsonResponse(result);
}
