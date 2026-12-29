import { rejects } from 'node:assert/strict';
import { expect } from 'chai';
import sinon from 'sinon';
import { noteService } from '../src/services/notes.js';

function fixture() {
  const repository = {
    find: sinon.stub(),
    create: sinon.stub(),
    update: sinon.stub(),
    remove: sinon.stub(),
    list: sinon.stub(),
    count: sinon.stub(),
    workspace: sinon.stub(),
    addCollection: sinon.stub(),
  };
  const forUser = sinon.spy((_userId: number) => repository);
  return { service: noteService(forUser), repository, forUser };
}

describe('Note service with a stub repository', () => {
  it('cleans formatting before writing and scopes both calls to the owner', async () => {
    const { service, repository, forUser } = fixture();
    repository.create.resolves(9);
    repository.find.resolves({ id: 9, content: '<p>Hi</p>', format: 'html' });
    const note = await service.create(7, {
      title: 'Greeting',
      format: 'html',
      content: '<p onclick="alert(1)">Hi</p>',
    });
    expect(repository.create.firstCall.args[0].content).to.equal('<p>Hi</p>');
    expect(note.id).to.equal(9);
    sinon.assert.calledWithExactly(repository.find, 9);
    expect(forUser.args).to.deep.equal([[7], [7]]);
  });
  it('distinguishes an outdated revision from an inaccessible note', async () => {
    const { service, repository } = fixture();
    repository.update.resolves(false);
    repository.find.onFirstCall().resolves({ id: 8 }).onSecondCall().resolves(undefined);
    const save = () => service.update(7, 8, { title: 'New', expectedRevision: 2 });
    await rejects(save, { statusCode: 409 });
    await rejects(save, { statusCode: 404 });
  });
  it('does not report success if deletion matched no owned note', async () => {
    const { service, repository } = fixture();
    repository.remove.resolves(false);
    await rejects(service.remove(7, 8, 1), { statusCode: 404 });
    repository.find.resolves({ id: 8, revision: 2 });
    await rejects(service.remove(7, 8, 1), { statusCode: 409 });
  });
  it('preserves a deletion lookup failure instead of treating it as a missing note', async () => {
    const { service, repository } = fixture();
    const cause = new Error('Lookup unavailable');
    repository.remove.resolves(false);
    repository.find.rejects(cause);
    await rejects(service.remove(7, 8, 1), { message: 'Could not complete note deletion', cause });
  });
  it('exposes checklist previews without sending full tasks or content', async () => {
    const { service, repository } = fixture();
    repository.list.resolves([
      {
        id: 4,
        revision: 1,
        content: 'Body',
        tasks: [
          { text: 'Milk', done: true },
          { text: 'Tea', done: false },
        ],
      },
    ]);
    repository.count.resolves(3);
    repository.workspace.resolves({});
    const page = await service.list(7, { page: 2, limit: 2 });
    expect(page.meta.totalPages).to.equal(2);
    expect(page.data).to.deep.equal([{ id: 4, completed: 1, taskCount: 2, preview: 'Milk · Tea' }]);
  });
});
