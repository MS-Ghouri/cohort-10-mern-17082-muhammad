import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

// The two test runners both emit src/... paths relative to their own workspace.
// Sonar runs from the repo root, so a bare src/... could map to the wrong file.
function report(workspace) {
  const root = resolve(workspace);
  const lcov = readFileSync(resolve(root, 'coverage/lcov.info'), 'utf8');
  let count = 0;
  const normalized = lcov.replace(/^SF:([^\r\n]+)/gm, (_, source) => {
    const path = resolve(root, source.replaceAll('\\', '/'));
    if (!path.startsWith(root + sep) || !existsSync(path)) {
      throw new Error('Unresolved coverage source in ' + workspace + ': ' + source);
    }
    count++;
    return 'SF:' + relative(process.cwd(), path).split(sep).join('/');
  });
  if (!count || !normalized.includes('DA:')) throw new Error('No coverage data for ' + workspace);
  console.log(workspace + ': ' + count + ' covered source files');
  return normalized.trimEnd() + '\n';
}

const combined = report('backend') + report('frontend');
mkdirSync('coverage', { recursive: true });
writeFileSync('coverage/notesify.info', combined);
