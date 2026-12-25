import { createServer } from 'node:http';
import { expect } from 'chai';
import sinon from 'sinon';
import { createLogger } from '../src/config/logger.js';
import { createShutdown } from '../src/lifecycle.js';

describe('HTTP shutdown', () => {
  afterEach(() => sinon.restore());
  const logger = createLogger({ LOG_LEVEL: 'silent' });
  it('drains the server once and exits successfully', () => {
    const server = createServer();
    const close = sinon.stub(server, 'close').callsFake((callback) => {
      callback?.();
      return server;
    });
    const exit = sinon.spy();
    const shutdown = createShutdown(server, logger, exit);
    shutdown('SIGTERM');
    shutdown('SIGTERM');
    expect(close.calledOnce).to.equal(true);
    expect(exit.calledOnceWithExactly(0)).to.equal(true);
  });
  it('preserves a fatal exit status after draining', () => {
    const server = createServer();
    sinon.stub(server, 'close').callsFake((callback) => {
      callback?.();
      return server;
    });
    const exit = sinon.spy();
    createShutdown(server, logger, exit)('fatal', 1);
    expect(exit.calledWithExactly(1)).to.equal(true);
  });
  it('closes the database once after HTTP draining and reports close failures', async () => {
    const server = createServer();
    sinon.stub(server, 'close').callsFake((callback) => {
      callback?.();
      return server;
    });
    const closeDb = sinon.stub().rejects(new Error('failed'));
    const status = await new Promise<number>((resolve) => {
      const stop = createShutdown(server, logger, resolve, 1000, closeDb);
      stop('SIGINT');
      stop('SIGINT');
    });
    expect(status).to.equal(1);
    expect(closeDb.calledOnce).to.equal(true);
  });
  it('bounds shutdown time and closes remaining connections', () => {
    const clock = sinon.useFakeTimers();
    const server = createServer();
    sinon.stub(server, 'close').returns(server);
    const force = sinon.stub(server, 'closeAllConnections');
    const exit = sinon.spy();
    createShutdown(server, logger, exit, 20)('SIGTERM');
    clock.tick(20);
    expect(force.calledOnce).to.equal(true);
    expect(exit.calledOnceWithExactly(1)).to.equal(true);
  });
});
