import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  uploadAudio,
  saveContract,
  saveWageLog,
  syncOfflineData,
  registerWorkerCloud,
  deleteCloudWorkerData,
} from '../src/services/supabaseClient.js';
import {
  saveContractLocal,
  saveWageLogLocal,
  getContractByIdLocal,
  clearLocalStore,
  getUnsyncedRecords,
} from '../src/db/localStore.js';

describe('supabaseClient offline-safe sync', () => {
  beforeEach(async () => {
    await clearLocalStore();
  });

  it('returns graceful offline status when Supabase credentials are missing', async () => {
    const audioRes = await uploadAudio(new Blob(['abc'], { type: 'audio/webm' }), 'c-1.webm', { client: null });
    expect(audioRes.ok).toBe(false);
    expect(audioRes.offline).toBe(true);

    const contractRes = await saveContract({ client_id: 'c-1', employer_name: 'Test', work_type: 'Mason', proof_hash: '00' }, { client: null });
    expect(contractRes.ok).toBe(false);
    expect(contractRes.offline).toBe(true);

    const wageRes = await saveWageLog({ client_id: 'w-1', expected_wage_inr: 600, paid_wage_inr: 400 }, { client: null });
    expect(wageRes.ok).toBe(false);
    expect(wageRes.offline).toBe(true);
  });

  it('uploads audio, saves records, and syncs unsynced IndexedDB rows via Supabase client', async () => {
    const uploadMock = vi.fn(async () => ({ data: { path: 'contracts/c1.webm' }, error: null }));
    const createSignedUrlMock = vi.fn(async () => ({ data: { signedUrl: 'https://example.supabase.co/signed' }, error: null }));
    const upsertMock = vi.fn((row) => ({
      select: () => ({
        single: async () => ({ data: { id: `remote-${row.client_id}`, ...row }, error: null }),
      }),
    }));

    const fakeClient = {
      storage: {
        from: vi.fn(() => ({
          upload: uploadMock,
          createSignedUrl: createSignedUrlMock,
        })),
      },
      from: vi.fn(() => ({
        upsert: upsertMock,
      })),
    };

    await saveContractLocal({
      client_id: 'c1',
      employer_name: 'Sharma Builders',
      work_type: 'Plumber',
      daily_wage_inr: 700,
      duration_days: 5,
      proof_hash: 'h123',
      proof_timestamp: '2026-12-14T10:00:00.000Z',
    });
    await saveWageLogLocal({
      client_id: 'w1',
      contract_client_id: 'c1',
      work_date: '2026-12-14',
      expected_wage_inr: 700,
      paid_wage_inr: 700,
    });

    const syncRes = await syncOfflineData({ client: fakeClient, isOnline: true });

    expect(syncRes.ok).toBe(true);
    expect(syncRes.synced.contracts).toBe(1);
    expect(syncRes.synced.wage_logs).toBe(1);

    const remaining = await getUnsyncedRecords();
    expect(remaining.contracts).toHaveLength(0);
    expect(remaining.wage_logs).toHaveLength(0);
  });

  it('registers worker profile without plaintext PIN and deletes cloud records on privacy wipe', async () => {
    const upsertPayloadSpy = vi.fn();
    const deleteInSpy = vi.fn(async () => ({ error: null }));
    const deleteEqSpy = vi.fn(async () => ({ error: null }));
    const storageRemoveSpy = vi.fn(async () => ({ data: [], error: null }));

    const fakeClient = {
      storage: {
        from: vi.fn(() => ({
          remove: storageRemoveSpy,
        })),
      },
      from: vi.fn(() => ({
        upsert: (row) => {
          upsertPayloadSpy(row);
          return {
            select: () => ({
              single: async () => ({ data: { id: 'worker-uuid-1', ...row }, error: null }),
            }),
          };
        },
        delete: () => ({
          in: deleteInSpy,
          eq: deleteEqSpy,
        }),
      })),
    };

    const workerRes = await registerWorkerCloud(
      { phone: '9876543210', preferred_language: 'hi-IN', pin: '1234', pin_hash: 'deadbeef' },
      { client: fakeClient, isOnline: true }
    );
    expect(workerRes.ok).toBe(true);
    expect(upsertPayloadSpy).toHaveBeenCalledTimes(1);
    const sentWorker = upsertPayloadSpy.mock.calls[0][0];
    expect(sentWorker.pin).toBeUndefined();
    expect(sentWorker.phone).toBe('9876543210');

    const delRes = await deleteCloudWorkerData(
      {
        phone: '9876543210',
        contractClientIds: ['c1'],
        wageClientIds: ['w1'],
        claimClientIds: ['cl1'],
        audioPaths: ['contracts/c1.webm'],
      },
      { client: fakeClient, isOnline: true }
    );
    expect(delRes.ok).toBe(true);
    expect(deleteInSpy).toHaveBeenCalledTimes(3);
    expect(deleteEqSpy).toHaveBeenCalledTimes(1);
    expect(storageRemoveSpy).toHaveBeenCalledWith(['contracts/c1.webm']);
  });

  it('persists synced audio_path locally and wipes cloud rows by workerId when deleting', async () => {
    const deleteEqSpy = vi.fn(async () => ({ error: null }));
    const deleteInSpy = vi.fn(async () => ({ error: null }));
    const storageRemoveSpy = vi.fn(async () => ({ data: [], error: null }));

    const fakeClient = {
      storage: {
        from: vi.fn(() => ({
          upload: vi.fn(async () => ({ data: { path: 'contracts/c_audio.webm' }, error: null })),
          createSignedUrl: vi.fn(async () => ({ data: { signedUrl: 'https://example.supabase.co/s' }, error: null })),
          remove: storageRemoveSpy,
        })),
      },
      from: vi.fn(() => ({
        upsert: (row) => ({
          select: () => ({
            single: async () => ({ data: { id: 'remote-c-audio', ...row }, error: null }),
          }),
        }),
        delete: () => ({
          in: deleteInSpy,
          eq: deleteEqSpy,
        }),
      })),
    };

    await saveContractLocal({
      client_id: 'c_audio',
      employer_name: 'Verma Works',
      work_type: 'Mason',
      daily_wage_inr: 650,
      duration_days: 3,
      proof_hash: 'hash-a',
      audio_blob: new Blob(['audio-bytes'], { type: 'audio/webm' }),
    });

    const syncRes = await syncOfflineData({ client: fakeClient, isOnline: true, workerId: 'worker-uuid-9' });
    expect(syncRes.ok).toBe(true);
    const localAfterSync = await getContractByIdLocal('c_audio');
    expect(localAfterSync.audio_path).toBe('contracts/c_audio.webm');

    const delRes = await deleteCloudWorkerData(
      {
        phone: '9876543210',
        workerId: 'worker-uuid-9',
        audioPaths: [localAfterSync.audio_path],
      },
      { client: fakeClient, isOnline: true }
    );
    expect(delRes.ok).toBe(true);
    expect(deleteEqSpy).toHaveBeenCalledWith('worker_id', 'worker-uuid-9');
    expect(deleteEqSpy).toHaveBeenCalledWith('phone', '9876543210');
    expect(storageRemoveSpy).toHaveBeenCalledWith(['contracts/c_audio.webm']);
  });
});
