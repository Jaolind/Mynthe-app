import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { getAllSessions, logSession } from '../src/storage/db';

describe('getAllSessions', () => {
  it('giver en tom liste, når der ikke er logget noget', async () => {
    expect(await getAllSessions()).toEqual([]);
  });

  it('indeholder en session, efter den er logget', async () => {
    await logSession({ id: 'lyde-1', startedAt: 1_000, endedAt: 2_000, activity: 'lyde', items: 6 });
    const alle = await getAllSessions();
    expect(alle).toHaveLength(1);
    expect(alle[0]).toMatchObject({ activity: 'lyde', endedAt: 2_000 });
  });
});
