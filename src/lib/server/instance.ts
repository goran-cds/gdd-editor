import path from 'node:path';
import { Storage } from './storage.ts';

/** Where project folders live. Override with GDD_DATA_DIR (absolute or relative to the cwd). */
export const DATA_DIR = path.resolve(process.env.GDD_DATA_DIR ?? 'projects');

export const storage = new Storage(DATA_DIR);
