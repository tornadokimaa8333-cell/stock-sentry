import { readInventory, stateOf } from "@/lib/sheets";

export const dynamic = "force-dynamic";

const badge: Record<string, { label: string; bg: string; fg: string }> = {
  OUT: { label: "Out of stock", bg: "#fde8e8", fg: "#b71c1c" },
  LOW: { label: "Running low", bg: "#fff6dd", fg: "#8a6d00" },
  OK: { label: "In stock", bg: "#e7f6ec", fg: "#1b6e3c" },
};

export default async function Home() {
  let items: Awaited<ReturnType<typeof readInventory>> = [];
  let error = "";
  try {
    items = await readInventory();
  } catch {
    error = "Couldn't reach the Google Sheet. Check the service account setup.";
  }

  const sorted = [...items].sort(
    (a, b) =>
      ({ OUT: 0, LOW: 1, OK: 2 })[stateOf(a)] - ({ OUT: 0, LOW: 1, OK: 2 })[stateOf(b)]
  );
  const outCount = items.filter((i) => stateOf(i) === "OUT").length;
  const lowCount = items.filter((i) => stateOf(i) === "LOW").length;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "0 auto", padding: "40px 20px" }}>
      <h1 style={{ fontSize: 26, marginBottom: 4 }}>Shop stock monitor</h1>
      <p style={{ color: "#777", marginTop: 0 }}>
        Live view of your Google Sheet. Alerts email you automatically — this page is just for checking in.
      </p>

      {error ? (
        <p style={{ background: "#fde8e8", color: "#b71c1c", padding: 14, borderRadius: 8 }}>{error}</p>
      ) : (
        <>
          <div style={{ display: "flex", gap: 12, margin: "20px 0" }}>
            <Stat label="Out of stock" value={outCount} color="#b71c1c" />
            <Stat label="Running low" value={lowCount} color="#8a6d00" />
            <Stat label="Total items" value={items.length} color="#333" />
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#999", fontSize: 12 }}>
                <th style={{ padding: "8px 6px" }}>PRODUCT</th>
                <th style={{ padding: "8px 6px", textAlign: "center" }}>LEFT</th>
                <th style={{ padding: "8px 6px", textAlign: "center" }}>ALERT AT</th>
                <th style={{ padding: "8px 6px", textAlign: "right" }}>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((i) => {
                const s = badge[stateOf(i)];
                return (
                  <tr key={i.row} style={{ borderTop: "1px solid #eee" }}>
                    <td style={{ padding: "12px 6px", fontWeight: 600 }}>{i.name}</td>
                    <td style={{ padding: "12px 6px", textAlign: "center" }}>{i.quantity}</td>
                    <td style={{ padding: "12px 6px", textAlign: "center", color: "#999" }}>{i.threshold}</td>
                    <td style={{ padding: "12px 6px", textAlign: "right" }}>
                      <span style={{ background: s.bg, color: s.fg, padding: "4px 10px", borderRadius: 12, fontSize: 12 }}>
                        {s.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ flex: 1, border: "1px solid #eee", borderRadius: 10, padding: "14px 16px" }}>
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 12, color: "#999" }}>{label}</div>
    </div>
  );
}
