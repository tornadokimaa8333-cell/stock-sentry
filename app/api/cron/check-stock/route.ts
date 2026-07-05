import { NextResponse } from "next/server";
import {
  readInventory,
  readAlertState,
  writeAlertState,
  stateOf,
  type Item,
  type StockState,
} from "@/lib/sheets";
import { sendAlertEmail } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/check-stock
 * Called by Vercel Cron (see vercel.json). Protected by CRON_SECRET.
 *
 * Logic: an email is sent ONLY when an item transitions into a worse
 * state (OK->LOW, OK->OUT, LOW->OUT). Recovering back to OK resets it,
 * so the next dip alerts again. No spam on every poll.
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [items, lastStates] = await Promise.all([
      readInventory(),
      readAlertState(),
    ]);

    const newlyOut: Item[] = [];
    const newlyLow: Item[] = [];
    const nextStates: Record<string, StockState> = {};

    const severity: Record<StockState, number> = { OK: 0, LOW: 1, OUT: 2 };

    for (const item of items) {
      const current = stateOf(item);
      const previous = lastStates[item.name] ?? "OK";
      nextStates[item.name] = current;

      // Only alert on a transition into a worse state
      if (severity[current] > severity[previous]) {
        if (current === "OUT") newlyOut.push(item);
        else if (current === "LOW") newlyLow.push(item);
      }
    }

    await sendAlertEmail(newlyOut, newlyLow);
    await writeAlertState(nextStates);

    return NextResponse.json({
      checked: items.length,
      alerted: { out: newlyOut.map((i) => i.name), low: newlyLow.map((i) => i.name) },
    });
  } catch (err) {
    console.error("Stock check failed:", err);
    return NextResponse.json({ error: "Stock check failed" }, { status: 500 });
  }
}
