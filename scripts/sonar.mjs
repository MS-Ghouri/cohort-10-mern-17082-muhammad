import { scan } from '@sonar/scan';
import './coverage.mjs';

if (!process.env.SONAR_TOKEN)
  throw new Error('Set SONAR_TOKEN for your local SonarQube project first.');
await scan({
  serverUrl: process.env.SONAR_HOST_URL || 'http://127.0.0.1:9018',
  token: process.env.SONAR_TOKEN,
});
