import { z } from 'zod';
import { buildApp } from './app.ts';
import { parseConfig } from './config.ts';

function loadConfig() {
  try {
    return parseConfig(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error(`Invalid configuration:\n${z.prettifyError(error)}`);
      process.exit(1);
    }
    throw error;
  }
}

const config = loadConfig();
const app = buildApp();

await app.listen({ port: config.PORT, host: '0.0.0.0' });
