import { expect } from 'chai';
import { loadConfig } from '../src/config/env.js';

describe('environment configuration', () => {
  it('uses documented development defaults', () => {
    expect(loadConfig({})).to.deep.equal({
      NODE_ENV: 'development',
      PORT: 5000,
      CLIENT_ORIGIN: 'http://localhost:5173',
      LOG_LEVEL: 'info',
    });
  });
  it('parses a valid configured port', () => {
    expect(loadConfig({ PORT: '5100', NODE_ENV: 'test' }).PORT).to.equal(5100);
  });
  for (const port of ['0', '65536', 'abc', '1.5', '']) {
    it(`rejects invalid port ${JSON.stringify(port)}`, () => {
      expect(() => loadConfig({ PORT: port })).to.throw('PORT');
    });
  }
  it('rejects unsupported modes and levels', () => {
    expect(() => loadConfig({ NODE_ENV: 'staging' })).to.throw('NODE_ENV');
    expect(() => loadConfig({ LOG_LEVEL: 'verbose' })).to.throw('LOG_LEVEL');
  });
  it('rejects origins with credentials, paths, or non-HTTP schemes', () => {
    for (const origin of [
      'https://example.com/path',
      'https://user:secret@example.com',
      'file:///tmp',
      'http://localhost:5173/',
    ]) {
      expect(() => loadConfig({ CLIENT_ORIGIN: origin })).to.throw('CLIENT_ORIGIN');
    }
  });
  it('does not expose invalid configuration values', () => {
    let message = '';
    try {
      loadConfig({ CLIENT_ORIGIN: 'private-configuration-value' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).to.contain('CLIENT_ORIGIN');
    expect(message).not.to.contain('private-configuration-value');
  });
});
