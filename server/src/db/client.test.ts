import { createServer, type Server, type Socket } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, pingDatabase } from './client.ts';

describe('pingDatabase', () => {
  // A server that accepts connections but never answers stands in for a hung Postgres.
  const sockets = new Set<Socket>();
  let hung: Server;
  // Under load the server can accept the connection after the test ended, so late sockets must be destroyed too.
  let closing = false;
  let port: number;

  beforeAll(async () => {
    hung = createServer((socket) => {
      if (closing) socket.destroy();
      else sockets.add(socket);
    });
    await new Promise<void>((resolve) => hung.listen(0, '127.0.0.1', resolve));
    const address = hung.address();
    if (address === null || typeof address === 'string') throw new Error('no TCP address');
    port = address.port;
  });

  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => hung.close(() => resolve()));
  });

  it('rejects when the database does not answer within the timeout', async () => {
    const connection = createDatabase(`postgres://u:p@127.0.0.1:${port}/db`);
    try {
      await expect(pingDatabase(connection.db, 50)).rejects.toThrow('timed out after 50 ms');
    } finally {
      // The pool cannot end while its client waits on the silent server.
      closing = true;
      for (const socket of sockets) socket.destroy();
      await connection.close();
    }
  });
});
