import { expect } from 'chai';
import { randomBytes } from 'node:crypto';
import { loadSigningKey } from '../src/config/session.js';
describe('Session configuration', () => {
  it('requires a full signing key without disclosing values', () => {
    expect(() => loadSigningKey({})).to.throw('JWT_SECRET');
    expect(() => loadSigningKey({ JWT_SECRET: 'bad-key' })).to.throw(
      /^JWT_SECRET must contain 32 random bytes in hex. Run npm run db:init locally\.$/,
    );
    const key = randomBytes(32);
    expect(loadSigningKey({ JWT_SECRET: key.toString('hex') })).to.deep.equal(key);
  });
});
