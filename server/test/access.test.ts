import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, signUp, start, stop } from './helpers';

before(start);
after(stop);

/** Every id-based route, tried by someone who doesn't own the record. */
test("nobody can read or change another user's records", async () => {
  const owner = await signUp();
  const other = await signUp();
  const make = async (path: string, body: unknown, key: string) => {
    const res = await call('POST', path, body, owner.token);
    assert.equal(res.status, 201, `${path}: ${JSON.stringify(res.body)}`);
    return res.body[key]._id as string;
  };

  const project = await make('/projects', { name: 'Private' }, 'project');
  const task = await make(`/projects/${project}/tasks`, { title: 'Secret plan' }, 'task');
  const comment = await make(`/tasks/${task}/comments`, { content: 'Secret note' }, 'comment');
  const cycle = await make(`/projects/${project}/cycles`, { name: 'C', startDate: '2027-01-01', endDate: '2027-01-14' }, 'cycle');
  const habit = await make('/habits', { title: 'H' }, 'habit');
  const app = await make('/internships', { companyName: 'Acme', role: 'Intern' }, 'application');
  const session = await make('/focus/start', { duration: 25 }, 'session');
  await call('POST', `/habits/${habit}/log`, {}, owner.token);

  const attempts: [string, string, unknown?][] = [
    ['GET', `/projects/${project}`],
    ['PUT', `/projects/${project}`, { name: 'Taken' }],
    ['PATCH', `/projects/${project}/archive`],
    ['DELETE', `/projects/${project}`],
    ['GET', `/projects/${project}/tasks`],
    ['GET', `/projects/${project}/board`],
    ['POST', `/projects/${project}/tasks`, { title: 'Planted' }],
    ['GET', `/tasks/${task}`],
    ['PATCH', `/tasks/${task}`, { title: 'Taken' }],
    ['DELETE', `/tasks/${task}`],
    ['POST', `/tasks/${task}/comments`, { content: 'Planted' }],
    ['DELETE', `/tasks/${task}/comments/${comment}`],
    ['GET', `/projects/${project}/cycles`],
    ['POST', `/projects/${project}/cycles`, { name: 'X', startDate: '2027-01-01', endDate: '2027-01-02' }],
    ['GET', `/projects/${project}/cycles/${cycle}`],
    ['PUT', `/projects/${project}/cycles/${cycle}`, { name: 'Taken' }],
    ['DELETE', `/projects/${project}/cycles/${cycle}`],
    ['POST', `/projects/${project}/cycles/${cycle}/tasks`, { taskId: task }],
    ['DELETE', `/projects/${project}/cycles/${cycle}/tasks/${task}`],
    ['PUT', `/habits/${habit}`, { title: 'Taken' }],
    ['POST', `/habits/${habit}/log`, {}],
    ['DELETE', `/habits/${habit}`],
    ['PUT', `/internships/${app}`, { role: 'Taken' }],
    ['PATCH', `/internships/${app}/status`, { status: 'Offer' }],
    ['DELETE', `/internships/${app}`],
    ['PATCH', `/focus/${session}/end`],
    ['DELETE', `/focus/${session}`],
    ['POST', '/focus/start', { duration: 25, habitId: habit }],
  ];
  for (const [method, path, body] of attempts) {
    assert.equal((await call(method, path, body, other.token)).status, 404, `${method} ${path}`);
  }

  // These answer 200, but must do and show nothing
  assert.deepEqual((await call('GET', `/habits/${habit}/logs`, undefined, other.token)).body.logs, []);
  assert.deepEqual((await call('GET', '/tasks/search?q=Secret', undefined, other.token)).body.results, []);
  await call('POST', '/tasks/reorder', { updates: [{ id: task, orderIndex: 9, status: 'done' }] }, other.token);

  const detail = await call('GET', `/tasks/${task}`, undefined, owner.token);
  assert.equal(detail.body.task.title, 'Secret plan');
  assert.equal(detail.body.task.status, 'backlog');
  assert.equal(detail.body.comments.length, 1);
});

test('every private route needs a session', async () => {
  for (const path of ['/projects', '/tasks/search?q=ab', '/habits', '/internships', '/focus/stats', '/dashboard', '/account/export']) {
    assert.equal((await call('GET', path)).status, 401, path);
  }
});

test('updates cannot move a record to another user or project', async () => {
  const a = await signUp();
  const b = await signUp();
  const project = (await call('POST', '/projects', { name: 'P', userId: b.user._id }, a.token)).body.project;
  assert.equal(project.userId, a.user._id);
  const task = (await call('POST', `/projects/${project._id}/tasks`, { title: 'T' }, a.token)).body.task;
  const res = await call('PATCH', `/tasks/${task._id}`, { userId: b.user._id, projectId: b.user._id, cycleId: b.user._id }, a.token);
  assert.equal(res.body.task.userId, a.user._id);
  assert.equal(res.body.task.projectId, project._id);
  assert.equal(res.body.task.cycleId, null);
});
