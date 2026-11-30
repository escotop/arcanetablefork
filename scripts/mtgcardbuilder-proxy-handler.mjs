// Gallery search on mtgcardbuilder.com, done server side: their admin-ajax.php answers with
// two Access-Control-Allow-Origin headers (the caller's origin and "*"), which browsers
// reject, so the app can't call it directly. Only the gallery search is forwarded.
const CARD_BUILDER_AJAX = 'https://mtgcardbuilder.com/wp-admin/admin-ajax.php';
const MAX_SEARCH_LENGTH = 200;
const ORDERS = new Set(['newest', 'oldest', 'popular']);

export async function handleCardBuilderGalleryRequest(requestUrl) {
  const params = new URL(requestUrl, 'http://localhost').searchParams;
  const search = (params.get('search') ?? '').trim();
  if (!search || search.length > MAX_SEARCH_LENGTH) {
    return { status: 400, body: { error: 'Invalid search' } };
  }
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.get('cpage') ?? '1', 10) || 1));
  const order = ORDERS.has(params.get('order')) ? params.get('order') : 'newest';

  const form = new FormData();
  form.append('action', 'builder_ajax');
  form.append('method', 'search_gallery_cards');
  form.append('search', search);
  form.append('order', order);
  form.append('nsfw', '0');
  form.append('other', '0');
  form.append('cpage', String(page));

  try {
    const upstream = await fetch(CARD_BUILDER_AJAX, {
      method: 'POST',
      body: form,
      headers: { 'User-Agent': 'UntappedTable/1.0 (custom card art search)' },
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      return { status: upstream.status, body: { error: 'Gallery search failed' } };
    }
    try {
      return { status: 200, body: JSON.parse(text) };
    } catch {
      return { status: 502, body: { error: 'Gallery returned an invalid response' } };
    }
  } catch {
    return { status: 502, body: { error: 'Failed to reach the gallery' } };
  }
}
