import { expect } from 'chai';
import sinon from 'sinon';
import type { Pool } from 'mysql2/promise';
import { noteRepository } from '../src/repositories/notes.js';
import { sessionRepository } from '../src/repositories/sessions.js';
import { userRepository } from '../src/repositories/users.js';

function fixture() {
  const execute = sinon.stub();
  // Only the promise-based execute method is used by these repositories.
  const db = { execute } as unknown as Pool;
  return { execute, db };
}

describe('Repositories with a stub MySQL driver', () => {
  it('exposes only public user fields', async () => {
    const { execute, db } = fixture();
    const created = new Date(0);
    execute.resolves([
      [
        {
          id: 3,
          name: 'River',
          email: 'river@example.org',
          password_hash: 'private',
          created_at: created,
        },
      ],
    ]);
    expect(await userRepository(db).findPublic(3)).to.deep.equal({
      id: 3,
      name: 'River',
      email: 'river@example.org',
      createdAt: created.toISOString(),
    });
  });
  it('binds logout to both session and owner', async () => {
    const { execute, db } = fixture();
    await sessionRepository(db).remove('active', 4);
    sinon.assert.calledOnceWithExactly(execute, sinon.match(/WHERE id=\? AND user_id=\?/), [
      'active',
      4,
    ]);
  });
  it('keeps the owner and revision guard together on a failed update', async () => {
    const { execute, db } = fixture();
    execute.resolves([{ affectedRows: 0 }]);
    expect(
      await noteRepository(db, 5).update(11, { title: 'Change', expectedRevision: 2 }),
    ).to.equal(false);
    const [sql, args] = execute.firstCall.args;
    expect(sql).to.include('WHERE user_id=? AND id=? AND (? IS NULL OR revision=?)');
    expect(args.slice(-4)).to.deep.equal([5, 11, 2, 2]);
  });
  it('passes the same bound filters to the page and its count', async () => {
    const { execute, db } = fixture();
    const notes = noteRepository(db, 5);
    const query = { page: 3, limit: 10, category: 'Work', q: "River's list" };
    execute
      .onFirstCall()
      .resolves([[]])
      .onSecondCall()
      .resolves([[{ total: 0 }]]);
    await notes.list(query);
    await notes.count(query);
    const filters = [5, 'active', 'Work', query.q, query.q, query.q];
    expect(execute.firstCall.args[1]).to.deep.equal([...filters, '10', '20']);
    expect(execute.secondCall.args[1]).to.deep.equal(filters);
    for (const call of execute.getCalls()) expect(call.args[0]).not.to.include(query.q);
  });
});
