import { Resend } from "resend";
import type { Item } from "./sheets";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = process.env.ALERT_FROM || "Stock Sentry <alerts@yourdomain.com>";
const TO = () => (process.env.ALERT_TO || "").split(",").map((s) => s.trim());

function rowHtml(i: Item, badge: string, color: string) {
  return `<tr>
    <td style="padding:10px 14px;border-bottom:1px solid #eee;font-weight:600">${i.name}</td>
    <td style="padding:10px 14px;border-bottom:1px solid #eee;text-align:center">${i.quantity}</td>
    <td style="padding:10px 14px;border-bottom:1px solid #eee;text-align:center;color:#888">${i.threshold}</td>
    <td style="padding:10px 14px;border-bottom:1px solid #eee;text-align:center">
      <span style="background:${color};color:#fff;padding:3px 10px;border-radius:12px;font-size:12px">${badge}</span>
    </td>
  </tr>`;
}

/**
 * Sends ONE combined email per cron run covering every item that just
 * changed state. Keeps the shop owner's inbox sane.
 */
export async function sendAlertEmail(outItems: Item[], lowItems: Item[]) {
  if (!outItems.length && !lowItems.length) return;

  const urgent = outItems.length > 0;
  const subject = urgent
    ? `🔴 OUT OF STOCK: ${outItems.map((i) => i.name).slice(0, 3).join(", ")}${outItems.length > 3 ? ` +${outItems.length - 3} more` : ""}`
    : `🟡 Low stock: ${lowItems.map((i) => i.name).slice(0, 3).join(", ")}${lowItems.length > 3 ? ` +${lowItems.length - 3} more` : ""}`;

  const rows =
    outItems.map((i) => rowHtml(i, "OUT OF STOCK", "#d32f2f")).join("") +
    lowItems.map((i) => rowHtml(i, "LOW", "#f9a825")).join("");

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto">
    <h2 style="margin:24px 0 4px">Stock alert for your shop</h2>
    <p style="color:#666;margin:0 0 20px">These items need your attention. Restock soon to avoid lost sales.</p>
    <table style="width:100%;border-collapse:collapse;border:1px solid #eee;border-radius:8px">
      <tr style="background:#fafafa">
        <th style="padding:10px 14px;text-align:left;font-size:12px;color:#888">PRODUCT</th>
        <th style="padding:10px 14px;font-size:12px;color:#888">LEFT</th>
        <th style="padding:10px 14px;font-size:12px;color:#888">ALERT AT</th>
        <th style="padding:10px 14px;font-size:12px;color:#888">STATUS</th>
      </tr>
      ${rows}
    </table>
    <p style="color:#aaa;font-size:12px;margin-top:20px">
      Sent automatically by Stock Sentry. Update quantities in your Google Sheet as usual —
      you'll only get another email if something changes.
    </p>
  </div>`;

  await resend.emails.send({ from: FROM, to: TO(), subject, html });
}
