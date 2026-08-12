import { useState, useEffect, useCallback } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useIpInfo } from "./hooks/useIpInfo";
import { useLiveSpeedTest } from "./hooks/useLiveSpeedTest";
import { getVerdict } from "./utils/verdict";

// ─── Types ────────────────────────────────────────────────────────────────────

type SignalStrength = "excellent" | "fair" | "weak";
type Band = "2.4GHz" | "5GHz" | "6GHz";
type Security = "WPA3" | "WPA2" | "WEP" | "Open";

interface Network {
  id: string;
  ssid: string;
  bssid: string;
  rssi: number;
  band: Band;
  channel: number;
  security: Security;
  frequency: number;
  stability: number;
  history: number[];
}

type Screen = "dashboard" | "detail" | "analytics";

// ─── Constants ────────────────────────────────────────────────────────────────

const NETWORKS_SEED: Network[] = [
  { id: "n1", ssid: "Apex-HQ-5G", bssid: "A4:C3:F0:12:88:E1", rssi: -32, band: "5GHz", channel: 36, security: "WPA3", frequency: 5180, stability: 97, history: [-33,-32,-31,-33,-32,-30,-32,-33,-31,-32,-31,-30] },
  { id: "n2", ssid: "Nexus-Office", bssid: "B8:27:EB:4D:A1:3C", rssi: -48, band: "5GHz", channel: 44, security: "WPA2", frequency: 5220, stability: 82, history: [-50,-48,-47,-49,-48,-50,-47,-46,-48,-49,-47,-48] },
  { id: "n3", ssid: "CloudNet-2.4", bssid: "DC:A6:32:99:7F:B2", rssi: -61, band: "2.4GHz", channel: 6, security: "WPA2", frequency: 2437, stability: 71, history: [-63,-61,-62,-60,-61,-64,-62,-61,-60,-63,-61,-62] },
  { id: "n4", ssid: "GuestWifi", bssid: "F0:18:98:55:CC:4A", rssi: -67, band: "2.4GHz", channel: 1, security: "Open", frequency: 2412, stability: 55, history: [-68,-67,-70,-67,-65,-69,-68,-66,-70,-68,-67,-69] },
  { id: "n5", ssid: "Starlink-Link", bssid: "3C:37:86:AA:11:D9", rssi: -54, band: "5GHz", channel: 149, security: "WPA3", frequency: 5745, stability: 88, history: [-55,-54,-53,-55,-54,-56,-54,-53,-55,-54,-53,-54] },
  { id: "n6", ssid: "ASUS_ROG_6G", bssid: "70:4D:7B:C2:E3:88", rssi: -43, band: "6GHz", channel: 5, security: "WPA3", frequency: 5975, stability: 93, history: [-44,-43,-42,-44,-43,-42,-43,-44,-43,-42,-43,-44] },
  { id: "n7", ssid: "TP-Link_2EF3", bssid: "50:D4:F7:77:8A:02", rssi: -74, band: "2.4GHz", channel: 11, security: "WPA2", frequency: 2462, stability: 44, history: [-75,-74,-78,-74,-73,-76,-74,-75,-77,-74,-76,-74] },
  { id: "n8", ssid: "NETGEAR44", bssid: "9C:3D:CF:BB:56:E0", rssi: -58, band: "2.4GHz", channel: 6, security: "WEP", frequency: 2437, stability: 61, history: [-59,-58,-61,-58,-57,-60,-58,-59,-60,-57,-59,-58] },
];

function getSignalStrength(rssi: number): SignalStrength {
  if (rssi >= -55) return "excellent";
  if (rssi >= -65) return "fair";
  return "weak";
}

function getSignalColor(rssi: number): string {
  const s = getSignalStrength(rssi);
  if (s === "excellent") return "#22C55E";
  if (s === "fair") return "#F59E0B";
  return "#EF4444";
}

function getSignalLabel(rssi: number): string {
  const s = getSignalStrength(rssi);
  if (s === "excellent") return "Excellent";
  if (s === "fair") return "Fair";
  return "Weak";
}

function getSignalGlow(rssi: number): string {
  const s = getSignalStrength(rssi);
  if (s === "excellent") return "glow-green";
  if (s === "fair") return "glow-amber";
  return "glow-red";
}

function avgRssi(nets: Network[]): number {
  return Math.round(nets.reduce((s, n) => s + n.rssi, 0) / nets.length);
}

type RealConnectionStats = {
  supported: boolean;
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  online: boolean;
};

function useRealConnection() {
  const [connectionStats, setConnectionStats] = useState<RealConnectionStats>(() => ({
    supported: false,
    effectiveType: "unknown",
    downlinkMbps: null as number | null,
    rttMs: null as number | null,
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
  }));

  useEffect(() => {
    if (typeof navigator === "undefined") return;

    // TS doesn't include consistent cross-browser types for navigator.connection.
    const nav = navigator as any;
    const connection = nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;

    const syncConnection = () => {
      setConnectionStats({
        supported: Boolean(connection),
        effectiveType: connection?.effectiveType ?? "unknown",
        downlinkMbps: typeof connection?.downlink === "number" ? connection.downlink : null,
        rttMs: typeof connection?.rtt === "number" ? connection.rtt : null,
        online: navigator.onLine,
      });
    };

    syncConnection();

    window.addEventListener("online", syncConnection);
    window.addEventListener("offline", syncConnection);
    connection?.addEventListener?.("change", syncConnection);

    return () => {
      window.removeEventListener("online", syncConnection);
      window.removeEventListener("offline", syncConnection);
      connection?.removeEventListener?.("change", syncConnection);
    };
  }, []);

  return connectionStats;
}

// ─── Sparkline History ────────────────────────────────────────────────────────

function generateHistoryData(base: number, points = 60): { t: string; v: number }[] {
  const data = [];
  let val = base;
  for (let i = 0; i < points; i++) {
    val = Math.max(-90, Math.min(-25, val + (Math.random() - 0.5) * 3));
    data.push({ t: `${i}s`, v: Math.round(val) });
  }
  return data;
}

// ─── Signal Bars ──────────────────────────────────────────────────────────────

function SignalBars({ rssi, size = "md" }: { rssi: number; size?: "sm" | "md" | "lg" }) {
  const color = getSignalColor(rssi);
  const strength = getSignalStrength(rssi);
  const filled = strength === "excellent" ? 4 : strength === "fair" ? 3 : rssi >= -72 ? 2 : 1;
  const heights = size === "sm" ? [5, 8, 11, 14] : size === "lg" ? [10, 16, 22, 28] : [7, 11, 15, 19];
  const w = size === "sm" ? 3 : size === "lg" ? 5 : 4;
  const gap = 2;
  const totalW = heights.length * w + (heights.length - 1) * gap;

  return (
    <svg width={totalW} height={heights[3]} viewBox={`0 0 ${totalW} ${heights[3]}`} style={{ display: "block" }}>
      {heights.map((h, i) => (
        <rect
          key={i}
          x={i * (w + gap)}
          y={heights[3] - h}
          width={w}
          height={h}
          rx={1}
          fill={i < filled ? color : "rgba(139,147,167,0.25)"}
        />
      ))}
    </svg>
  );
}

// ─── Security Badge ───────────────────────────────────────────────────────────

function SecurityBadge({ type }: { type: Security }) {
  const styles: Record<Security, { bg: string; text: string; border: string }> = {
    WPA3: { bg: "rgba(34,197,94,0.12)", text: "#22C55E", border: "rgba(34,197,94,0.3)" },
    WPA2: { bg: "rgba(59,130,246,0.12)", text: "#60A5FA", border: "rgba(59,130,246,0.3)" },
    WEP:  { bg: "rgba(245,158,11,0.12)", text: "#F59E0B", border: "rgba(245,158,11,0.3)" },
    Open: { bg: "rgba(239,68,68,0.12)", text: "#EF4444", border: "rgba(239,68,68,0.3)" },
  };
  const s = styles[type];
  return (
    <span
      className="font-mono"
      style={{
        background: s.bg,
        color: s.text,
        border: `1px solid ${s.border}`,
        fontSize: "10px",
        fontWeight: 600,
        padding: "2px 7px",
        borderRadius: "999px",
        letterSpacing: "0.05em",
        whiteSpace: "nowrap",
      }}
    >
      {type}
    </span>
  );
}

// ─── Band Badge ───────────────────────────────────────────────────────────────

function BandBadge({ band }: { band: Band }) {
  const color = band === "6GHz" ? "#A78BFA" : band === "5GHz" ? "#60A5FA" : "#8B93A7";
  return (
    <span
      className="font-mono"
      style={{
        color,
        background: `${color}18`,
        border: `1px solid ${color}40`,
        fontSize: "10px",
        fontWeight: 600,
        padding: "2px 6px",
        borderRadius: "999px",
        whiteSpace: "nowrap",
      }}
    >
      {band}
    </span>
  );
}

// ─── Mini Sparkline ───────────────────────────────────────────────────────────

function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const w = 64, h = 24;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");
  const areaPath = `M${data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" L")} L${w},${h} L0,${h} Z`;

  return (
    <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={`sg-${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#sg-${color.replace("#","")})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─── Arc Gauge ────────────────────────────────────────────────────────────────

function ArcGauge({ rssi }: { rssi: number }) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const r = 85;
  const startAngle = -220;
  const endAngle = 40;
  const totalAngle = endAngle - startAngle;

  // rssi range: -90 (worst) to -25 (best)
  const pct = Math.max(0, Math.min(1, (rssi - (-90)) / ((-25) - (-90))));
  const fillAngle = startAngle + totalAngle * pct;

  function polarToXY(angle: number, rad: number) {
    const rad2 = (angle * Math.PI) / 180;
    return { x: cx + rad * Math.cos(rad2), y: cy + rad * Math.sin(rad2) };
  }

  function arcPath(from: number, to: number, rad: number) {
    const s = polarToXY(from, rad);
    const e = polarToXY(to, rad);
    const large = Math.abs(to - from) > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${rad} ${rad} 0 ${large} 1 ${e.x} ${e.y}`;
  }

  const color = getSignalColor(rssi);
  const trackColor = "rgba(31,36,48,0.8)";

  // Gradient arc segments
  const segments = [
    { from: startAngle, to: startAngle + totalAngle * 0.33, color: "#EF4444" },
    { from: startAngle + totalAngle * 0.33, to: startAngle + totalAngle * 0.66, color: "#F59E0B" },
    { from: startAngle + totalAngle * 0.66, to: endAngle, color: "#22C55E" },
  ];

  return (
    <svg width={size} height={size} style={{ overflow: "visible" }}>
      {/* Track */}
      <path
        d={arcPath(startAngle, endAngle, r)}
        fill="none"
        stroke={trackColor}
        strokeWidth={14}
        strokeLinecap="round"
      />
      {/* Colored fill */}
      {pct > 0 && (
        <path
          d={arcPath(startAngle, fillAngle, r)}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 8px ${color}60)` }}
        />
      )}
      {/* Center dBm */}
      <text x={cx} y={cy - 10} textAnchor="middle" fontSize={38} fontWeight={700} fill="#F5F7FA" fontFamily="JetBrains Mono, monospace">
        {rssi}
      </text>
      <text x={cx} y={cy + 18} textAnchor="middle" fontSize={13} fill="#8B93A7" fontFamily="Inter, sans-serif">
        dBm
      </text>
      <text x={cx} y={cy + 38} textAnchor="middle" fontSize={13} fontWeight={600} fill={color} fontFamily="Inter, sans-serif">
        {getSignalLabel(rssi)}
      </text>
      {/* Scale labels */}
      {(() => {
        const startP = polarToXY(startAngle, r + 20);
        const endP = polarToXY(endAngle, r + 20);
        return (
          <>
            <text x={startP.x - 6} y={startP.y + 4} fontSize={9} fill="#8B93A7" textAnchor="middle" fontFamily="JetBrains Mono, monospace">-90</text>
            <text x={endP.x + 6} y={endP.y + 4} fontSize={9} fill="#8B93A7" textAnchor="middle" fontFamily="JetBrains Mono, monospace">-25</text>
          </>
        );
      })()}
    </svg>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 8, padding: "6px 12px" }}>
      <div style={{ color: "#8B93A7", fontSize: 11, marginBottom: 2 }}>{label}</div>
      <div className="font-mono" style={{ color: "#F5F7FA", fontSize: 13, fontWeight: 600 }}>{payload[0].value} dBm</div>
    </div>
  );
}

// ─── NavBar ───────────────────────────────────────────────────────────────────

function NavBar({ screen, onNav, scanning }: { screen: Screen; onNav: (s: Screen) => void; scanning: boolean }) {
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 50,
      background: "rgba(11,14,20,0.9)",
      backdropFilter: "blur(12px)",
      WebkitBackdropFilter: "blur(12px)",
      borderBottom: "1px solid #1F2430",
      display: "flex", alignItems: "center", gap: 0,
      padding: "0 24px", height: 56,
    }}>
      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginRight: 32 }}>
        <svg width={28} height={28} viewBox="0 0 28 28" fill="none">
          <circle cx={14} cy={14} r={13} stroke="#3B82F6" strokeWidth={1.5} strokeOpacity={0.4} />
          <circle cx={14} cy={14} r={3} fill="#3B82F6" />
          <path d="M7 14 C7 9.58 10.58 6 15 6" stroke="#3B82F6" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.6} />
          <path d="M21 14 C21 18.42 17.42 22 13 22" stroke="#3B82F6" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.6} />
          <path d="M4 14 C4 7.37 9.37 2 16 2" stroke="#3B82F6" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.35} />
          <path d="M24 14 C24 20.63 18.63 26 12 26" stroke="#3B82F6" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.35} />
        </svg>
        <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.04em", color: "#F5F7FA" }}>
          WiFi<span style={{ color: "#3B82F6" }}>SENSE</span>
        </span>
      </div>

      {/* Nav items */}
      <div style={{ display: "flex", gap: 4, flex: 1 }}>
        {(["dashboard", "analytics"] as Screen[]).map((s) => (
          <button
            key={s}
            onClick={() => onNav(s)}
            style={{
              padding: "6px 14px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 500,
              border: "none",
              cursor: "pointer",
              background: screen === s ? "rgba(59,130,246,0.15)" : "transparent",
              color: screen === s ? "#60A5FA" : "#8B93A7",
              transition: "all 0.15s",
              textTransform: "capitalize",
            }}
          >
            {s === "dashboard" ? "Dashboard" : "Analytics"}
          </button>
        ))}
      </div>

      {/* Scan status */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div
            className={scanning ? "pulse-dot" : ""}
            style={{
              width: 7, height: 7, borderRadius: "50%",
              background: scanning ? "#22C55E" : "#8B93A7",
              boxShadow: scanning ? "0 0 6px #22C55E" : "none",
            }}
          />
          <span style={{ fontSize: 12, color: scanning ? "#22C55E" : "#8B93A7", fontWeight: 500 }}>
            {scanning ? "Scanning..." : "Idle"}
          </span>
        </div>
        <button style={{
          background: "rgba(31,36,48,0.8)", border: "1px solid #1F2430",
          borderRadius: 8, padding: "5px 8px", cursor: "pointer", color: "#8B93A7",
        }}>
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx={12} cy={12} r={3} />
            <path d="M19.07 4.93A10 10 0 0 0 4.93 19.07M19.07 4.93A10 10 0 0 1 19.07 19.07" />
            <line x1={12} y1={2} x2={12} y2={4} />
            <line x1={12} y1={20} x2={12} y2={22} />
            <line x1={2} y1={12} x2={4} y2={12} />
            <line x1={20} y1={12} x2={22} y2={12} />
          </svg>
        </button>
      </div>
    </nav>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, accent, icon }: { label: string; value: string; sub?: string; accent?: string; icon?: React.ReactNode }) {
  return (
    <div
      className="glass-card"
      style={{
        borderRadius: 12, padding: "20px 22px",
        minWidth: 180, flex: 1,
        display: "flex", flexDirection: "column", gap: 6,
        position: "relative", overflow: "hidden",
      }}
    >
      {accent && (
        <div style={{
          position: "absolute", inset: 0,
          background: `radial-gradient(ellipse at 90% 10%, ${accent}18 0%, transparent 70%)`,
          pointerEvents: "none",
        }} />
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</span>
        {icon && <span style={{ color: accent || "#8B93A7", opacity: 0.8 }}>{icon}</span>}
      </div>
      <div className="font-mono" style={{ fontSize: 26, fontWeight: 700, color: accent || "#F5F7FA", letterSpacing: "-0.02em", lineHeight: 1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: "#8B93A7", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// ─── Skeleton Loader ──────────────────────────────────────────────────────────

function SkeletonNetworkItem() {
  return (
    <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <div className="skeleton" style={{ width: 22, height: 22, borderRadius: "50%" }} />
        <div className="skeleton" style={{ flex: 1, height: 14 }} />
        <div className="skeleton" style={{ width: 48, height: 20, borderRadius: 999 }} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <div className="skeleton" style={{ width: 70, height: 12 }} />
        <div className="skeleton" style={{ width: 50, height: 12 }} />
      </div>
    </div>
  );
}

// ─── Network List Item ────────────────────────────────────────────────────────

function NetworkListItem({ net, selected, onClick }: { net: Network; selected: boolean; onClick: () => void }) {
  const color = getSignalColor(net.rssi);
  return (
    <div
      className={`network-item${selected ? " selected" : ""}`}
      onClick={onClick}
      style={{
        background: selected ? "rgba(59,130,246,0.08)" : "#141821",
        border: `1px solid ${selected ? "rgba(59,130,246,0.4)" : "#1F2430"}`,
        borderRadius: 12,
        padding: "14px 16px",
        cursor: "pointer",
        display: "flex", flexDirection: "column", gap: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <SignalBars rssi={net.rssi} size="sm" />
        <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "#F5F7FA", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{net.ssid}</span>
        <SecurityBadge type={net.security} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span className="font-mono" style={{ fontSize: 13, fontWeight: 700, color }}>{net.rssi} dBm</span>
          <BandBadge band={net.band} />
          <span className="font-mono" style={{ fontSize: 11, color: "#8B93A7" }}>ch {net.channel}</span>
        </div>
        <MiniSparkline data={net.history} color={color} />
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "60px 24px", color: "#8B93A7" }}>
      <svg width={48} height={48} viewBox="0 0 48 48" fill="none">
        <circle cx={24} cy={24} r={22} stroke="#1F2430" strokeWidth={2} />
        <path d="M12 24 C12 17.37 17.37 12 24 12" stroke="#1F2430" strokeWidth={2} strokeLinecap="round" />
        <path d="M36 24 C36 30.63 30.63 36 24 36" stroke="#1F2430" strokeWidth={2} strokeLinecap="round" />
        <circle cx={24} cy={24} r={3} fill="#1F2430" />
      </svg>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: "#4B5468", marginBottom: 4 }}>No networks found</div>
        <div style={{ fontSize: 12 }}>Move closer to a Wi-Fi source or start a scan</div>
      </div>
    </div>
  );
}

// ─── Screen 1: Dashboard ──────────────────────────────────────────────────────

function Dashboard({ networks, selectedId, onSelect, onDetail, connection }: {
  networks: Network[];
  selectedId: string;
  onSelect: (id: string) => void;
  onDetail: () => void;
  connection: RealConnectionStats;
}) {
  const selected = networks.find(n => n.id === selectedId) || networks[0];
  const strongest = networks.reduce((a, b) => a.rssi > b.rssi ? a : b);
  const avg = avgRssi(networks);
  const ch6Count = networks.filter(n => n.channel === 6).length;
  const ipInfo = useIpInfo();
  const speedTest = useLiveSpeedTest();
  const verdict = getVerdict(
    speedTest.rttMs,
    speedTest.downloadMbps,
    connection.supported ? connection.effectiveType : null,
  );
  const verdictStyles: Record<"excellent" | "good" | "fair" | "poor", { bg: string; border: string; heading: string }> = {
    excellent: { bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.38)", heading: "#22C55E" },
    good: { bg: "rgba(59,130,246,0.14)", border: "rgba(59,130,246,0.38)", heading: "#60A5FA" },
    fair: { bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.38)", heading: "#F59E0B" },
    poor: { bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.38)", heading: "#EF4444" },
  };
  const [histData, setHistData] = useState(() => generateHistoryData(selected.rssi));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      setHistData(generateHistoryData(selected.rssi));
      setLoading(false);
    }, 600);
    return () => clearTimeout(t);
  }, [selectedId, selected.rssi]);

  const congestionScore = Math.round((networks.filter(n => n.channel === 6 || n.channel === 1 || n.channel === 11).length / networks.length) * 10);
  const color = getSignalColor(selected.rssi);
  const unsupportedConnectionText = "Not supported on this browser";

  return (
    <div style={{ flex: 1, overflow: "auto", padding: "24px" }}>
      {/* KPI Row */}
      <div style={{ display: "flex", gap: 12, marginBottom: 24, overflowX: "auto", paddingBottom: 4 }}>
        <KpiCard
          label="Networks Found"
          value={`${networks.length}`}
          sub={`${networks.filter(n => getSignalStrength(n.rssi) === "excellent").length} excellent`}
          accent="#3B82F6"
          icon={<svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" /></svg>}
        />
        <KpiCard
          label="Strongest Signal"
          value={`${strongest.rssi}`}
          sub={strongest.ssid}
          accent="#22C55E"
          icon={<svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>}
        />
        <KpiCard
          label="Average Signal"
          value={`${avg}`}
          sub={getSignalLabel(avg) + " quality"}
          accent={getSignalColor(avg)}
          icon={<svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>}
        />
        <KpiCard
          label="Channel Congestion"
          value={`${congestionScore}/10`}
          sub={`${ch6Count} nets on ch 6`}
          accent="#F59E0B"
          icon={<svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>}
        />
      </div>

      {/* Live connection card */}
      <div className="glass-card" style={{ borderRadius: 12, padding: "18px 20px", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#F5F7FA", letterSpacing: "-0.01em" }}>
              Live Data — Your Actual Connection
            </span>
            <span
              className="font-mono"
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#60A5FA",
                background: "rgba(59,130,246,0.16)",
                border: "1px solid rgba(59,130,246,0.35)",
                borderRadius: 999,
                padding: "2px 7px",
                letterSpacing: "0.05em",
              }}
            >
              LIVE
            </span>
          </div>
          <button
            onClick={speedTest.runTest}
            disabled={speedTest.testing}
            style={{
              background: speedTest.testing ? "rgba(59,130,246,0.08)" : "rgba(59,130,246,0.14)",
              border: "1px solid rgba(59,130,246,0.35)",
              borderRadius: 8,
              padding: "6px 12px",
              color: speedTest.testing ? "#8B93A7" : "#60A5FA",
              fontSize: 12,
              fontWeight: 600,
              cursor: speedTest.testing ? "default" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {speedTest.testing && (
              <svg width={12} height={12} viewBox="0 0 24 24" fill="none" style={{ display: "block" }}>
                <circle cx={12} cy={12} r={9} stroke="currentColor" strokeOpacity="0.35" strokeWidth={2} />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite" />
                </path>
              </svg>
            )}
            {speedTest.testing ? "Testing..." : "Run Live Speed Test"}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Connection Type</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {connection.supported ? connection.effectiveType : unsupportedConnectionText}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Browser Downlink</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {connection.supported
                ? connection.downlinkMbps === null
                  ? "unknown"
                  : `${connection.downlinkMbps.toFixed(1)} Mbps`
                : unsupportedConnectionText}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Browser RTT</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {connection.supported
                ? connection.rttMs === null
                  ? "unknown"
                  : `${connection.rttMs} ms`
                : unsupportedConnectionText}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Online Status</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: connection.online ? "#22C55E" : "#EF4444" }}>{connection.online ? "Online" : "Offline"}</div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>ISP</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {ipInfo.loading ? "Loading..." : ipInfo.isp ?? "Unavailable"}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Location</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {ipInfo.loading
                ? "Loading..."
                : [ipInfo.city, ipInfo.region, ipInfo.country].filter(Boolean).join(", ") || "Unavailable"}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>IP Address</div>
            <div
              className="font-mono"
              style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA", wordBreak: "break-all", overflowWrap: "anywhere" }}
            >
              {ipInfo.loading ? "Loading..." : ipInfo.ip ?? "Unavailable"}
            </div>
          </div>
          <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Live Test Result</div>
            <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA" }}>
              {speedTest.testing
                ? "Testing..."
                : speedTest.rttMs === null && speedTest.downloadMbps === null
                  ? "Run test"
                  : `${speedTest.rttMs === null ? "--" : `${speedTest.rttMs} ms`} · ${speedTest.downloadMbps === null ? "--" : `${speedTest.downloadMbps} Mbps`}`}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 12,
            borderRadius: 10,
            padding: "14px 16px",
            background: verdictStyles[verdict.tier].bg,
            border: `1px solid ${verdictStyles[verdict.tier].border}`,
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 800, color: verdictStyles[verdict.tier].heading, letterSpacing: "-0.02em", marginBottom: 5 }}>
            {verdict.label}
          </div>
          <div style={{ fontSize: 12, color: "#B7C0D3" }}>{verdict.reasoning}</div>
        </div>

        {ipInfo.error && (
          <div style={{ marginTop: 10, fontSize: 11, color: "#F59E0B" }}>
            IP lookup issue: {ipInfo.error}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="dashboard-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 16 }}>
        {/* Network list */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#C4B5FD", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>
                Network Intelligence Simulation
              </div>
              <div style={{ fontSize: 11, color: "#4B5468" }}>
                Demonstrates multi-access-point monitoring at scale — deployable with real RSSI hardware (ESP32/WiFi scanner)
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              <span
                className="font-mono"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#C4B5FD",
                  background: "rgba(139,92,246,0.16)",
                  border: "1px solid rgba(139,92,246,0.35)",
                  borderRadius: 999,
                  padding: "2px 7px",
                  letterSpacing: "0.05em",
                }}
              >
                SIM
              </span>
              <span
                title="This section simulates a multi-network environment since browsers cannot read WiFi RSSI directly (OS-level restriction on all devices). Your Live Data card above is 100% real."
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#C4B5FD",
                  background: "rgba(139,92,246,0.16)",
                  border: "1px solid rgba(139,92,246,0.35)",
                  cursor: "help",
                }}
              >
                i
              </span>
            </div>
          </div>
          {loading ? (
            Array(4).fill(0).map((_, i) => <SkeletonNetworkItem key={i} />)
          ) : networks.length === 0 ? (
            <EmptyState />
          ) : (
            networks
              .slice()
              .sort((a, b) => b.rssi - a.rssi)
              .map((net) => (
                <NetworkListItem
                  key={net.id}
                  net={net}
                  selected={net.id === selectedId}
                  onClick={() => { onSelect(net.id); if (window.innerWidth < 768) onDetail(); }}
                />
              ))
          )}
        </div>

        {/* Chart panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          <div
            style={{
              background: "#141821", border: "1px solid #1F2430",
              borderRadius: 12, padding: "20px 20px 16px",
              display: "flex", flexDirection: "column", gap: 16,
              position: "sticky", top: 80,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#F5F7FA", marginBottom: 2 }}>{selected.ssid}</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="font-mono" style={{ fontSize: 12, color }}>
                    {selected.rssi} dBm
                  </span>
                  <span style={{ fontSize: 11, color, background: `${color}18`, border: `1px solid ${color}30`, borderRadius: 999, padding: "1px 7px", fontWeight: 600 }}>
                    {getSignalLabel(selected.rssi)}
                  </span>
                </div>
              </div>
              <button
                onClick={onDetail}
                style={{
                  background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.3)",
                  borderRadius: 8, padding: "6px 14px", color: "#60A5FA", fontSize: 12,
                  fontWeight: 600, cursor: "pointer",
                }}
              >
                View Detail →
              </button>
            </div>

            <div style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={histData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="sigGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2430" strokeOpacity={0.6} />
                  <XAxis dataKey="t" tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} interval={11} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill="url(#sigGrad)" dot={false} activeDot={{ r: 4, fill: color }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px" }}>
              <span style={{ fontSize: 10, color: "#4B5468" }}>60s ago</span>
              <span style={{ fontSize: 10, color: "#4B5468" }}>Live</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 2: Network Detail ─────────────────────────────────────────────────

function NetworkDetail({ net, onBack }: { net: Network; onBack: () => void }) {
  const color = getSignalColor(net.rssi);
  const histData = generateHistoryData(net.rssi, 80);

  const dBmScale = [
    { range: "-30 to -50", label: "Excellent", color: "#22C55E", desc: "Full bars. HD streaming, gaming." },
    { range: "-50 to -65", label: "Good", color: "#3B82F6", desc: "Solid connection. Most tasks work." },
    { range: "-65 to -75", label: "Fair", color: "#F59E0B", desc: "Usable. Expect some slowdowns." },
    { range: "-75 to -90", label: "Weak", color: "#EF4444", desc: "Marginal. May drop connection." },
  ];

  const stats = [
    { label: "Frequency", value: `${net.frequency} MHz`, mono: true },
    { label: "Channel", value: `${net.channel}`, mono: true },
    { label: "Security", value: net.security, mono: true },
    { label: "BSSID", value: net.bssid, mono: true },
    { label: "Band", value: net.band, mono: true },
    { label: "Stability Score", value: `${net.stability}%`, mono: true },
  ];

  return (
    <div style={{ flex: 1, overflow: "auto", padding: "24px", maxWidth: 900, margin: "0 auto", width: "100%" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32 }}>
        <button
          onClick={onBack}
          style={{
            background: "#141821", border: "1px solid #1F2430",
            borderRadius: 8, padding: "7px 14px",
            color: "#8B93A7", fontSize: 13, cursor: "pointer",
            display: "flex", alignItems: "center", gap: 6,
          }}
        >
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><polyline points="15 18 9 12 15 6" /></svg>
          Back
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: "-0.03em", color: "#F5F7FA" }}>{net.ssid}</h1>
          <div style={{ display: "flex", gap: 8, marginTop: 4, alignItems: "center" }}>
            <span style={{ fontSize: 12, color, background: `${color}18`, border: `1px solid ${color}30`, borderRadius: 999, padding: "2px 10px", fontWeight: 600 }}>
              {getSignalLabel(net.rssi)}
            </span>
            <SecurityBadge type={net.security} />
            <BandBadge band={net.band} />
          </div>
        </div>
      </div>

      {/* Gauge + Stats */}
      <div className="detail-grid" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 32, alignItems: "start", marginBottom: 32 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <ArcGauge rssi={net.rssi} />
        </div>

        {/* Stat grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {stats.map((s) => (
            <div key={s.label} style={{
              background: "#141821", border: "1px solid #1F2430",
              borderRadius: 10, padding: "14px 16px",
            }}>
              <div style={{ fontSize: 11, color: "#8B93A7", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{s.label}</div>
              <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: "#F5F7FA", wordBreak: "break-all" }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* History Chart */}
      <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px", marginBottom: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Signal History</div>
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={histData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="detailGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1F2430" strokeOpacity={0.6} />
              <XAxis dataKey="t" tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} interval={15} />
              <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill="url(#detailGrad)" dot={false} activeDot={{ r: 4, fill: color }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* dBm Scale */}
      <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px" }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Signal Quality Guide</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {dBmScale.map((row) => (
            <div key={row.range} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: row.color, boxShadow: `0 0 6px ${row.color}80`, flexShrink: 0 }} />
              <div className="font-mono" style={{ width: 110, fontSize: 12, color: row.color, fontWeight: 600 }}>{row.range}</div>
              <div style={{ width: 72, fontSize: 12, color: row.color, fontWeight: 700 }}>{row.label}</div>
              <div style={{ fontSize: 12, color: "#8B93A7" }}>{row.desc}</div>
            </div>
          ))}
          {/* Visual scale bar */}
          <div style={{ marginTop: 12, height: 8, borderRadius: 999, background: "linear-gradient(to right, #EF4444, #F59E0B, #3B82F6, #22C55E)", position: "relative" }}>
            {/* Marker */}
            {(() => {
              const pct = Math.max(0, Math.min(100, ((net.rssi - (-90)) / ((-30) - (-90))) * 100));
              return (
                <div style={{
                  position: "absolute", top: "50%", left: `${pct}%`,
                  transform: "translate(-50%,-50%)",
                  width: 14, height: 14, borderRadius: "50%",
                  background: color, border: "2px solid #0B0E14",
                  boxShadow: `0 0 8px ${color}80`,
                }} />
              );
            })()}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "0 2px" }}>
            <span className="font-mono" style={{ fontSize: 10, color: "#4B5468" }}>-90 dBm (weakest)</span>
            <span className="font-mono" style={{ fontSize: 10, color: "#4B5468" }}>-30 dBm (strongest)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 3: Analytics ──────────────────────────────────────────────────────

function Analytics({ networks }: { networks: Network[] }) {
  const sorted = [...networks].sort((a, b) => b.rssi - a.rssi);
  const bestNetwork = sorted[0];
  const worstNetwork = sorted[sorted.length - 1];
  const mostSecure = networks.filter(n => n.security === "WPA3")[0] || networks[0];

  // Channel congestion
  const channelCounts: Record<number, number> = {};
  networks.forEach(n => { channelCounts[n.channel] = (channelCounts[n.channel] || 0) + 1; });
  const mostCongestedChannel = Object.entries(channelCounts).sort((a, b) => Number(b[1]) - Number(a[1]))[0];

  // Security distribution
  const secDist: Record<string, number> = {};
  networks.forEach(n => { secDist[n.security] = (secDist[n.security] || 0) + 1; });
  const secData = Object.entries(secDist).map(([name, value]) => ({ name, value }));

  // Bar chart data
  const barData = sorted.map(n => ({
    name: n.ssid.length > 12 ? n.ssid.slice(0, 12) + "…" : n.ssid,
    rssi: n.rssi,
    fill: getSignalColor(n.rssi),
  }));

  // Channel heatmap data
  const channels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 36, 44, 48, 149, 153];
  const heatData = channels.map(ch => ({ ch: ch.toString(), count: channelCounts[ch] || 0 }));

  // Trend data
  const trendData = Array.from({ length: 20 }, (_, i) => ({
    t: `-${(20 - i) * 3}s`,
    avg: avgRssi(networks) + Math.round((Math.random() - 0.5) * 6),
  }));

  const PIE_COLORS: Record<string, string> = {
    WPA3: "#22C55E",
    WPA2: "#3B82F6",
    WEP: "#F59E0B",
    Open: "#EF4444",
  };

  return (
    <div style={{ flex: 1, overflow: "auto", padding: "24px" }}>
      {/* Insight cards */}
      <div style={{ display: "flex", gap: 12, marginBottom: 24, overflowX: "auto", paddingBottom: 4 }}>
        <div className="glass-card" style={{ flex: 1, minWidth: 200, borderRadius: 12, padding: "18px 20px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Most Congested Channel</div>
          <div className="font-mono" style={{ fontSize: 24, fontWeight: 700, color: "#F59E0B" }}>Ch {mostCongestedChannel[0]}</div>
          <div style={{ fontSize: 12, color: "#8B93A7", marginTop: 4 }}>{mostCongestedChannel[1]} networks competing</div>
        </div>
        <div className="glass-card" style={{ flex: 1, minWidth: 200, borderRadius: 12, padding: "18px 20px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Most Secure</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#22C55E", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{mostSecure.ssid}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}><SecurityBadge type={mostSecure.security} /></div>
        </div>
        <div className="glass-card" style={{ flex: 1, minWidth: 200, borderRadius: 12, padding: "18px 20px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Best Performing</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#22C55E", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{bestNetwork.ssid}</div>
          <div className="font-mono" style={{ fontSize: 13, color: "#22C55E", marginTop: 4 }}>{bestNetwork.rssi} dBm · {getSignalLabel(bestNetwork.rssi)}</div>
        </div>
      </div>

      {/* 2x2 Chart grid */}
      <div className="analytics-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Signal comparison bar chart */}
        <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Signal Strength Comparison</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2430" strokeOpacity={0.5} horizontal={false} />
                <XAxis type="number" domain={[-90, -20]} tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#8B93A7" }} tickLine={false} axisLine={false} width={80} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="rssi" radius={[0, 4, 4, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Security distribution donut */}
        <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Security Distribution</div>
          <div style={{ height: 220, display: "flex", alignItems: "center" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={secData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" paddingAngle={3}>
                  {secData.map((entry, i) => (
                    <Cell key={i} fill={PIE_COLORS[entry.name] || "#8B93A7"} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const e = payload[0];
                    return (
                      <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 8, padding: "6px 12px" }}>
                        <div className="font-mono" style={{ fontSize: 12, color: "#F5F7FA", fontWeight: 600 }}>{(e.payload as {name: string}).name}</div>
                        <div style={{ fontSize: 11, color: "#8B93A7" }}>{e.value} networks</div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => <span style={{ fontSize: 11, color: "#8B93A7" }}>{value}</span>}
                  iconType="circle"
                  iconSize={8}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channel congestion heatmap */}
        <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Channel Congestion</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {heatData.map((d) => {
              const intensity = d.count === 0 ? 0 : d.count === 1 ? 0.35 : d.count === 2 ? 0.65 : 1;
              const bg = d.count === 0 ? "#1F2430"
                : d.count === 1 ? "rgba(59,130,246,0.4)"
                : d.count === 2 ? "rgba(245,158,11,0.6)"
                : "rgba(239,68,68,0.8)";
              return (
                <div
                  key={d.ch}
                  title={`Ch ${d.ch}: ${d.count} networks`}
                  style={{
                    width: 44, height: 44, borderRadius: 8,
                    background: bg,
                    border: "1px solid rgba(255,255,255,0.06)",
                    display: "flex", flexDirection: "column",
                    alignItems: "center", justifyContent: "center",
                    cursor: "default",
                    opacity: intensity === 0 ? 0.5 : 1,
                    transition: "transform 0.15s",
                  }}
                >
                  <span className="font-mono" style={{ fontSize: 11, fontWeight: 700, color: d.count > 0 ? "#F5F7FA" : "#4B5468" }}>{d.ch}</span>
                  {d.count > 0 && <span style={{ fontSize: 9, color: "rgba(255,255,255,0.6)" }}>{d.count}</span>}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 14, alignItems: "center" }}>
            <span style={{ fontSize: 11, color: "#4B5468" }}>Clear</span>
            {["rgba(59,130,246,0.4)", "rgba(245,158,11,0.6)", "rgba(239,68,68,0.8)"].map((c, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: c }} />
                <span style={{ fontSize: 11, color: "#4B5468" }}>{["Low", "Med", "High"][i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Historical trend */}
        <div style={{ background: "#141821", border: "1px solid #1F2430", borderRadius: 12, padding: "20px" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#8B93A7", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Average Signal Trend</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2430" strokeOpacity={0.6} />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} interval={4} />
                <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "#4B5468", fontFamily: "JetBrains Mono" }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="avg" stroke="#3B82F6" strokeWidth={2} fill="url(#trendGrad)" dot={false} activeDot={{ r: 4, fill: "#3B82F6" }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── App Root ─────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [networks, setNetworks] = useState<Network[]>(NETWORKS_SEED);
  const [selectedId, setSelectedId] = useState(NETWORKS_SEED[0].id);
  const [scanning, setScanning] = useState(false);

  const selectedNetwork = networks.find(n => n.id === selectedId) || networks[0];

  const connection = useRealConnection();

  // Simulate live scan updates and pulse status in sync with data refreshes.
  useEffect(() => {
    let pulseTimeout: ReturnType<typeof setTimeout> | null = null;

    const interval = setInterval(() => {
      setScanning(true);
      setNetworks((prev) =>
        prev.map((network) => {
          const rssiShift = Math.floor(Math.random() * 7) - 3;
          const nextRssi = Math.max(-90, Math.min(-25, network.rssi + rssiShift));
          const nextHistory = [...network.history, nextRssi].slice(-12);

          return {
            ...network,
            rssi: nextRssi,
            history: nextHistory,
          };
        }),
      );

      if (pulseTimeout) clearTimeout(pulseTimeout);
      pulseTimeout = setTimeout(() => {
        setScanning(false);
      }, 550);
    }, 3000);

    return () => {
      clearInterval(interval);
      if (pulseTimeout) clearTimeout(pulseTimeout);
    };
  }, []);

  const handleNav = useCallback((s: Screen) => {
    setScreen(s);
  }, []);

  return (
    <div className="dot-grid" style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      background: "#0B0E14",
    }}>
      <NavBar screen={screen} onNav={handleNav} scanning={scanning} />

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
        {screen === "dashboard" && (
          <Dashboard
            networks={networks}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onDetail={() => setScreen("detail")}
            connection={connection}
          />
        )}
        {screen === "detail" && (
          <NetworkDetail
            net={selectedNetwork}
            onBack={() => setScreen("dashboard")}
          />
        )}
        {screen === "analytics" && (
          <Analytics networks={networks} />
        )}
      </div>

      {/* Mobile: bottom nav */}
      <style>{`
        @media (max-width: 768px) {
          .dashboard-grid { grid-template-columns: 1fr !important; }
          .kpi-row { overflow-x: auto; }
          .analytics-grid { grid-template-columns: 1fr !important; }
          .detail-grid { grid-template-columns: 1fr !important; }
          .detail-grid > :first-child { justify-self: center; }
        }
      `}</style>
    </div>
  );
}
