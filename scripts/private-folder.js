import { homedir } from 'node:os';
import { join } from 'node:path';

export const privateFolder = process.env.BODY_ATLAS_PRIVATE || join(homedir(), 'body-atlas-private');
