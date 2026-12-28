import { eq } from "drizzle-orm";
import { db, nextId, updateMetalOrder, type MetalOrder } from "../../data/mock-db.js";
import { getDbClient } from "../../db/client.js";
import { adminAuditLogsTable, metalOrdersTable } from "../../db/schema.js";
import { ApiError } from "../../middleware/error-handler.js";
import {
  assertLiveCustodyReady,
  getCustodyProvider,
  type AllocationResult,
} from "../../providers/custody/index.js";

/**
 * Buy-to-Allocate Order Saga (Phase 3):
 *   paid -> custody.allocate() -> custody.confirmAllocation() -> allocated
 *
 * Fail-closed invariants:
 *   1. If RESERVE_LIVE=true with a mock/stub custody provider, refuses immediately (503).
 *   2. If custodian allocation or confirmation fails, compensates by marking the order
 *      `failed` in PostgreSQL + mock-db and logging an immutable `admin_audit_logs` alert,
 *      never crediting unbacked metal.
 */
export async function executeAllocationSaga(
  order: MetalOrder,
): Promise<{ order: MetalOrder; allocation: AllocationResult }> {
  if (order.status !== "paid") {
    throw new ApiError(409, `Cannot allocate from status ${order.status}`);
  }

  const custody = getCustodyProvider();
  try {
    assertLiveCustodyReady(db.featureFlags.RESERVE_LIVE, custody);
  } catch (err) {
    throw new ApiError(
      503,
      err instanceof Error ? err.message : "Live custody provider required when RESERVE_LIVE=true",
    );
  }

  const dbClient = await getDbClient();

  try {
    const pending = await custody.allocate(order.grams, order.metal);
    const confirmed = await custody.confirmAllocation(pending.id);
    const allocNote = confirmed.liveVault
      ? `Allocated via live custodian (${custody.id})`
      : "Practice allocation via mock CustodyProvider — not a London vault or allocated-platform fill.";

    const nextOrder = updateMetalOrder(order.id, {
      status: "allocated",
      custodyAllocationId: confirmed.id,
      note: allocNote,
    });

    await dbClient
      .update(metalOrdersTable)
      .set({
        status: "allocated",
        custodyAllocationId: confirmed.id,
        note: allocNote,
        updatedAt: new Date(),
      })
      .where(eq(metalOrdersTable.id, order.id));

    return { order: nextOrder, allocation: confirmed };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "custody_allocation_failed";
    const failNote = `Allocation saga failed (${custody.id}): ${reason}. Order compensated to failed; no unbacked metal credited.`;

    updateMetalOrder(order.id, {
      status: "failed",
      note: failNote,
    });

    await dbClient
      .update(metalOrdersTable)
      .set({
        status: "failed",
        note: failNote,
        updatedAt: new Date(),
      })
      .where(eq(metalOrdersTable.id, order.id));

    await dbClient.insert(adminAuditLogsTable).values({
      id: nextId("aud"),
      actorId: "system_allocation_saga",
      action: "allocation_saga_failed",
      targetType: "metal_order",
      targetId: order.id,
      previousValue: "paid",
      newValue: JSON.stringify({ status: "failed", provider: custody.id, reason }),
    });

    throw new ApiError(502, `Custody allocation failed: ${reason}`);
  }
}
