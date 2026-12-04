export default function handler(req, res) {
  const { prompt = '' } = req.body || {};
  res.json({ url: 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true&seed=' + Date.now() });
}
