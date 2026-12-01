"use client";

import { useConvex } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { JournalDevice } from "@/lib/journal/device";
import { acknowledge, nextWrite, type LocalState } from "@/lib/journal/queue";

export function useSynchronization(
  owner: string,
  device: JournalDevice,
  state: LocalState,
  online: boolean,
) {
  const client = useConvex();
  const operation = nextWrite(state);
  const operationId = operation?.request.operationId;
  const [failure, setFailure] = useState<{
    id: string;
    attempt: number;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const pending = nextWrite(device.getSnapshot().state);
    if (!online || !pending || pending.request.operationId !== operationId)
      return;
    let active = true;
    setFailure(null);
    async function deliver() {
      if (!pending) return;
      const result = await client.mutation(api.journal.write, {
        ...pending.request,
        expectedOwnerId: owner,
      });
      // A reconnect can resubmit the same operation ID. Only acknowledge on
      // behalf of a live owner, regardless of which connection delivered it.
      if (active)
        await device.update((current) =>
          acknowledge(current, pending.request.operationId, result),
        );
    }
    deliver().catch(() => {
      if (active) setFailure({ id: pending.request.operationId, attempt });
    });
    return () => {
      active = false;
    };
  }, [client, device, owner, online, operationId, attempt]);

  return {
    failed: Boolean(
      operationId && failure?.id === operationId && failure.attempt === attempt,
    ),
    syncing: Boolean(operationId && online),
    retry() {
      setAttempt((n) => n + 1);
    },
  };
}
