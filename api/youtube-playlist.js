const API = 'https://www.googleapis.com/youtube/v3';

async function youtube(path, params, key) {
  const url = new URL(API + '/' + path);
  Object.entries({ ...params, key }).forEach(([k, v]) => url.searchParams.set(k, v));
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'YouTube API request failed');
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({ error: 'YouTube import is not configured' });
  try {
    const playlistId = String(req.body?.playlistId || '').trim();
    if (!/^[A-Za-z0-9_-]{8,}$/.test(playlistId)) return res.status(400).json({ error: 'Invalid YouTube playlist ID' });
    const details = await youtube('playlists', { part: 'snippet', id: playlistId }, key);
    const meta = details.items?.[0]?.snippet;
    if (!meta) return res.status(404).json({ error: 'Playlist not found or not public' });
    const tracks = [];
    let pageToken = '';
    do {
      const params = { part: 'snippet,contentDetails', playlistId, maxResults: '50' };
      if (pageToken) params.pageToken = pageToken;
      const data = await youtube('playlistItems', params, key);
      for (const item of data.items || []) {
        const s = item.snippet || {};
        const videoId = s.resourceId?.videoId;
        if (!videoId) continue;
        tracks.push({
          id: 'youtube-' + videoId,
          title: s.title || 'Unavailable video',
          artist: s.videoOwnerChannelTitle || s.channelTitle || 'YouTube',
          album: '',
          artwork: s.thumbnails?.medium?.url || s.thumbnails?.default?.url || '',
          provider: 'YouTube',
          providerUrl: 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId)
        });
      }
      pageToken = data.nextPageToken || '';
    } while (pageToken && tracks.length < 500);
    return res.status(200).json({
      name: meta.title || 'YouTube playlist', provider: 'YouTube',
      providerUrl: 'https://www.youtube.com/playlist?list=' + encodeURIComponent(playlistId),
      artwork: meta.thumbnails?.medium?.url || meta.thumbnails?.default?.url || '', tracks
    });
  } catch (error) {
    return res.status(502).json({ error: error.message || 'YouTube import failed' });
  }
}
