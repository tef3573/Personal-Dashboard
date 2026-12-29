declare const process: {
  env: Record<string, string | undefined>;
};

const DATABASES: Record<
  string,
  { id: string; titleProp: string; dateProp: string; statusProp?: string; checkProp?: string; priorityProp?: string }
> = {
  'master-tasks': {
    id: '26883710-c220-80d8-8ae8-c6b326c8c298',
    titleProp: 'Name',
    dateProp: 'Due Date',
    statusProp: 'Status',
    priorityProp: 'Urgency',
  },
  'uni-tasks': {
    id: '25683710-c220-80a4-bd8d-cd749a87481d',
    titleProp: 'Task',
    dateProp: 'Due Date',
    statusProp: 'Status',
    checkProp: 'Check ',
    priorityProp: 'Priority',
  },
  exams: {
    id: '30a83710-c220-8069-a0aa-ff60c84b2c09',
    titleProp: 'Task',
    dateProp: 'Exam Date',
    statusProp: 'Status',
    checkProp: 'Check ',
    priorityProp: 'Priority',
  },
};

function readTitle(prop: any): string {
  return (prop?.title || []).map((t: any) => t.plain_text).join('').trim() || 'Untitled';
}

function readDate(props: any, primary: string): string {
  return props?.[primary]?.date?.start || props?.['Date']?.date?.start || '';
}

function readDone(props: any, statusProp?: string, checkProp?: string): boolean {
  if (checkProp && typeof props?.[checkProp]?.checkbox === 'boolean') {
    return props[checkProp].checkbox;
  }
  const statusName = props?.[statusProp || 'Status']?.status?.name?.toLowerCase() || '';
  return ['done', 'completed', 'complete'].includes(statusName);
}

function readPriority(props: any, priorityProp?: string): string {
  if (!priorityProp) return '';
  return props?.[priorityProp]?.select?.name || '';
}

function parseBody(req: any) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export default async function handler(req: any, res: any) {
  const token = process.env.NOTION_API_KEY;
  if (!token) {
    return res.status(500).json({ error: 'NOTION_API_KEY is not configured' });
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Notion-Version': '2022-06-28',
    'Content-Type': 'application/json',
  };

  try {
    // 1. UPDATE (toggle done status / checkbox on an existing Notion page)
    if (req.method === 'PATCH') {
      const { pageId, source, done } = parseBody(req);
      const cfg = DATABASES[source || 'master-tasks'];
      if (!pageId || !cfg || typeof done !== 'boolean') {
        return res.status(400).json({ error: 'pageId, source, and boolean done are required' });
      }

      const properties: Record<string, any> = {};
      if (cfg.checkProp) {
        properties[cfg.checkProp] = { checkbox: done };
      } else if (cfg.statusProp) {
        properties[cfg.statusProp] = { status: { name: done ? 'Done' : 'Not started' } };
      }

      const response = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ properties }),
      });

      const data = await response.json();
      if (!response.ok) return res.status(response.status).json(data);
      return res.status(200).json({ ok: true, id: data.id, done });
    }

    // 2. CREATE (add a new task to a Notion database)
    if (req.method === 'POST') {
      const { source, text, date } = parseBody(req);
      const cfg = DATABASES[source || 'master-tasks'];
      if (!cfg || !text?.trim()) {
        return res.status(400).json({ error: 'source and non-empty text are required' });
      }

      const properties: Record<string, any> = {
        [cfg.titleProp]: { title: [{ text: { content: text.trim() } }] },
      };
      if (date) {
        properties[cfg.dateProp] = { date: { start: date } };
      }

      const response = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          parent: { database_id: cfg.id },
          properties,
        }),
      });

      const data = await response.json();
      if (!response.ok) return res.status(response.status).json(data);
      return res.status(201).json({
        ok: true,
        item: {
          id: data.id,
          source: source || 'master-tasks',
          text: text.trim(),
          date: date || '',
          done: false,
          priority: '',
          status: '',
          url: data.url || '',
        },
      });
    }

    // 3. READ (query a specific mapped database, sorted newest first)
    const dbKey = typeof req.query?.db === 'string' ? req.query.db : '';
    if (dbKey) {
      const cfg = DATABASES[dbKey];
      if (!cfg) {
        return res.status(400).json({
          error: `Unknown db parameter "${dbKey}". Use one of: ${Object.keys(DATABASES).join(', ')}`,
        });
      }

      const response = await fetch(`https://api.notion.com/v1/databases/${cfg.id}/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          page_size: 50,
          sorts: [{ property: cfg.dateProp, direction: 'descending' }],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json(data);
      }

      const items = (data.results || []).map((page: any) => {
        const props = page.properties || {};
        return {
          id: page.id,
          source: dbKey,
          text: readTitle(props[cfg.titleProp]),
          date: readDate(props, cfg.dateProp),
          done: readDone(props, cfg.statusProp, cfg.checkProp),
          priority: readPriority(props, cfg.priorityProp),
          status: props?.[cfg.statusProp || 'Status']?.status?.name || '',
          url: page.url || '',
        };
      });

      return res.status(200).json({ source: dbKey, count: items.length, items });
    }

    // 4. Default: discover all authorized databases
    const response = await fetch('https://api.notion.com/v1/search', {
      method: 'POST',
      headers,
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