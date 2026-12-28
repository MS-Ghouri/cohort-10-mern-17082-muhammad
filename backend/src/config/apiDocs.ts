import { readFileSync } from 'node:fs';
import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

let specification: object | undefined;

export function installApiDocs(app: Express) {
  const document = (specification ??= parse(
    readFileSync(new URL('../../../docs/openapi.yaml', import.meta.url), 'utf8'),
  ));
  app.get('/api/openapi.json', (_req, res) => res.json(document));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(document, {
      swaggerOptions: { validatorUrl: null, supportedSubmitMethods: ['get'] },
      customSiteTitle: 'Notesify API',
    }),
  );
}
