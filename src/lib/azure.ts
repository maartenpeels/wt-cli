import { execa } from 'execa';

export interface AzureWorkItem {
  id: number;
  title: string;
}

export interface AzureConfig {
  org: string;
  project: string;
  wiql?: string;
}

const DEFAULT_WIQL =
  "SELECT [System.Id], [System.Title] FROM WorkItems WHERE [System.AssignedTo] = @Me AND [System.State] NOT IN ('Closed', 'Resolved', 'Done', 'Removed') ORDER BY [System.ChangedDate] DESC";

export async function listAzureWorkItems(config: AzureConfig): Promise<AzureWorkItem[]> {
  const { stdout } = await execa('az', [
    'boards', 'query',
    '--wiql', config.wiql ?? DEFAULT_WIQL,
    '--org', config.org,
    '--project', config.project,
    '--output', 'json',
  ]);
  const data: unknown = JSON.parse(stdout);
  if (!Array.isArray(data)) return [];
  return (data as Array<{ id: number; fields?: { 'System.Title'?: string } }>)
    .map(item => ({ id: item.id, title: item.fields?.['System.Title'] ?? '' }))
    .filter(i => i.id && i.title);
}

export function slugifyWorkItem(id: number, title: string): string {
  return `${id}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
