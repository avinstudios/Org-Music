// Public Spotify OAuth client ID only. Never return server secrets here.
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const spotifyClientId = process.env.SPOTIFY_CLIENT_ID;
  if (!spotifyClientId) return res.status(503).json({ error: 'Spotify import is not configured' });
  return res.status(200).json({ spotifyClientId });
}
