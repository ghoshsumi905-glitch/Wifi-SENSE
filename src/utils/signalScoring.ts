export type SignalStrength = "excellent" | "fair" | "weak";

// The only place signal thresholds, labels and colors are defined.
export const SIGNAL_LEVELS = {
  excellent: { label: "Excellent", color: "#22C55E", min: -55, range: "-55 and above", desc: "HD streaming, gaming and video calls." },
  fair: { label: "Fair", color: "#F59E0B", min: -65, range: "-56 to -65", desc: "Usable. Expect some slowdowns." },
  weak: { label: "Weak", color: "#EF4444", min: -Infinity, range: "below -65", desc: "Marginal. May drop connection." },
} as const;

export function getSignalStrength(rssi: number): SignalStrength {
  if (rssi >= SIGNAL_LEVELS.excellent.min) return "excellent";
  if (rssi >= SIGNAL_LEVELS.fair.min) return "fair";
  return "weak";
}

export function getSignalQuality(rssi: number) {
  const strength = getSignalStrength(rssi);
  const { label, color } = SIGNAL_LEVELS[strength];
  const bars = strength === "excellent" ? 4 : strength === "fair" ? 3 : rssi >= -72 ? 2 : 1;
  return { strength, label, color, bars };
}

export function getChannelCongestion(networks: { channel: number; band: string }[]) {
  const counts: Record<string, { band: string; channel: number; count: number }> = {};
  networks.forEach(({ band, channel }) => {
    const key = `${band}:${channel}`;
    counts[key] ??= { band, channel, count: 0 };
    counts[key].count += 1;
  });
  return Object.values(counts).sort((a, b) => b.count - a.count || a.channel - b.channel);
}

export function getAverageSignal(networks: { rssi: number }[]) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return 0;
  }

  const total = networks.reduce((sum, network) => sum + Number(network.rssi || 0), 0);
  return total / networks.length;
}
