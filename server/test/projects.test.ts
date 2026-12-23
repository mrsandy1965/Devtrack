import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, signUp, start, stop } from './helpers';
import Task from '../models/Task';

before(start);
after(stop);

test('a project shows in the list, with its board and progress', async () => {
  const { token } = await signUp();
  const project = (await call('POST', '/projects', { name: 'Site' }, token)).body.project;
  const add = async (title: string, status = 'todo') =>
    (await call('POST', `/projects/${project._id}/tasks`, { title, status }, token)).body.task;
  const [one, two] = [await add('One'), await add('Two')];
  await add('Three', 'done');

  const list = await call('GET', '/projects', undefined, token);
  assert.equal(list.body.count, 1);
  assert.deepEqual(list.body.projects[0].stats, { todo: 2, done: 1, total: 3 });

  // Drag "Two" above "One"
  const updates = [two, one].map((t, i) => ({ id: t._id, orderIndex: i, status: 'todo' }));
  assert.equal((await call('POST', '/tasks/reorder', { updates }, token)).status, 200);
  const { board } = (await call('GET', `/projects/${project._id}/board`, undefined, token)).body;
  assert.deepEqual(board.todo.map((t: any) => t.title), ['Two', 'One']);
  assert.equal(board.done.length, 1);

  const filtered = await call('GET', `/projects/${project._id}/tasks?status=done&priority=`, undefined, token);
  assert.deepEqual(filtered.body.tasks.map((t: any) => t.title), ['Three']);
});

test('task history says what changed, and validation holds', async () => {
  const { token } = await signUp();
  const project = (await call('POST', '/projects', { name: 'P' }, token)).body.project;
  const task = (await call('POST', `/projects/${project._id}/tasks`, { title: 'T' }, token)).body.task;
  await call('PATCH', `/tasks/${task._id}`, { status: 'in_progress', dueDate: '2027-03-01' }, token);
  const detail = (await call('GET', `/tasks/${task._id}`, undefined, token)).body;
  assert.ok(detail.activity.some((a: any) => a.metadata.message === 'Changed status from backlog to in progress'));
  assert.equal((await call('PATCH', `/tasks/${task._id}`, { dueDate: null }, token)).body.task.dueDate, null);

  assert.equal((await call('PATCH', `/tasks/${task._id}`, { status: 'nope' }, token)).status, 400);
  assert.equal((await call('PATCH', `/tasks/${task._id}`, { title: ' ' }, token)).status, 400);
  assert.equal((await call('PATCH', `/tasks/${task._id}`, { estimate: 99 }, token)).status, 400);
  assert.equal((await call('GET', '/tasks/not-an-id', undefined, token)).status, 400);
});

test('search treats the text literally', async () => {
  const { token } = await signUp();
  const project = (await call('POST', '/projects', { name: 'P' }, token)).body.project;
  await call('POST', `/projects/${project._id}/tasks`, { title: 'Learn C++ (basics)' }, token);
  assert.equal((await call('GET', `/tasks/search?q=${encodeURIComponent('c++ (')}`, undefined, token)).body.count, 1);
  assert.equal((await call('GET', `/tasks/search?q=${encodeURIComponent('.*')}`, undefined, token)).body.count, 0);
});

test('cycles track progress, and deleting one frees its tasks', async () => {
  const { token } = await signUp();
  const project = (await call('POST', '/projects', { name: 'P' }, token)).body.project;
  const other = (await call('POST', '/projects', { name: 'Q' }, token)).body.project;
  const task = async (p: any, status: string) => (await call('POST', `/projects/${p._id}/tasks`, { title: status, status }, token)).body.task;
  const cycles = `/projects/${project._id}/cycles`;

  assert.equal((await call('POST', cycles, { name: 'Bad', startDate: '2027-01-10', endDate: '2027-01-01' }, token)).status, 400);
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const cycle = (await call('POST', cycles, { name: 'Now', startDate: day(-14), endDate: day(0) }, token)).body.cycle;
  assert.equal(cycle.status, 'active', 'the last day still counts');

  for (const s of ['todo', 'done']) await call('POST', `${cycles}/${cycle._id}/tasks`, { taskId: (await task(project, s))._id }, token);
  assert.equal((await call('POST', `${cycles}/${cycle._id}/tasks`, { taskId: (await task(other, 'todo'))._id }, token)).status, 400);
  const detail = (await call('GET', `${cycles}/${cycle._id}`, undefined, token)).body;
  assert.deepEqual(detail.progress, { total: 2, done: 1, remaining: 1, percent: 50 });

  await call('DELETE', `${cycles}/${cycle._id}`, undefined, token);
  assert.equal(await Task.countDocuments({ cycleId: cycle._id }), 0);
});

test('deleting a project deletes its tasks', async () => {
  const { token } = await signUp();
  const project = (await call('POST', '/projects', { name: 'P' }, token)).body.project;
  await call('POST', `/projects/${project._id}/tasks`, { title: 'T' }, token);
  assert.equal((await call('DELETE', `/projects/${project._id}`, undefined, token)).status, 200);
  assert.equal(await Task.countDocuments({ projectId: project._id }), 0);
});
