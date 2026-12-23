import './env';
import { randomBytes } from 'node:crypto';
import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import mongoose from 'mongoose';
import app from '../app';

let server: Server;
let base = '';

/** Runs the real app over HTTP against a throwaway database. */
export const start = async () => {
  const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName: `devtrack_test_${randomBytes(4).toString('hex')}`, serverSelectionTimeoutMS: 5000 });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await new Promise<void>((done) => { server = app.listen(0, done); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
};

export const stop = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await new Promise((done) => server.close(done));
};

export interface Reply { status: number; body: any }

export const call = async (method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}): Promise<Reply> => {
  const raw = Buffer.isBuffer(body) || typeof body === 'string';
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : raw ? (body as string) : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: parsed };
};

export const signUp = async (extra: Record<string, unknown> = {}) => {
  const email = `${randomBytes(5).toString('hex')}@example.com`;
  const password = 'correct horse';
  const { status, body } = await call('POST', '/auth/register', { name: 'Test User', email, password, ...extra });
  if (status !== 201) throw new Error(`sign-up failed: ${JSON.stringify(body)}`);
  return { email, password, token: body.token as string, user: body.user };
};
