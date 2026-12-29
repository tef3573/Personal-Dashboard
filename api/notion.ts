export default async function handler(req: any, res: any) {
  const token = process.env.NOTION_API_KEY;
  if (!token) {
    return res.status(500).json({ error: 'NOTION_API_KEY is not configured' });
  }

  try {
    const response = await fetch('https://api.notion.com/v1/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filter: { value: 'database', property: 'object' },
        page_size: 25,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    const databases = (data.results || []).map((db: any) => ({
      id: db.id,
      title: (db.title || []).map((t: any) => t.plain_text).join('') || 'Untitled',
      properties: Object.entries(db.properties || {}).map(([name, prop]: [string, any]) => ({
        name,
        type: prop.type,
      })),
    }));

    return res.status(200).json({ count: databases.length, databases });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to reach Notion API' });
  }
}