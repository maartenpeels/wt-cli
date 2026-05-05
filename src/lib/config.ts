import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

export interface AzureConfig {
  org: string;
  project: string;
  wiql?: string;
}

export interface WtConfig {
  ai_cmd?: string;
  azure?: AzureConfig;
}

const DEFAULTS: WtConfig = {};

export function loadConfig(localDir: string): WtConfig {
  const configPath = path.join(localDir, 'wt.yaml');
  if (!fs.existsSync(configPath)) return DEFAULTS;

  const raw = yaml.load(fs.readFileSync(configPath, 'utf8'));
  if (!raw || typeof raw !== 'object') return DEFAULTS;

  return { ...DEFAULTS, ...(raw as WtConfig) };
}
