type VerdictTier = "excellent" | "good" | "fair" | "poor";

interface VerdictResult {
  label: string;
  tier: VerdictTier;
  reasoning: string;
}

export function getVerdict(
  rttMs: number | null,
  downloadMbps: number | null,
  effectiveType: string | null,
  error: string | null = null,
): VerdictResult {
  if (error) {
    return { label: "Speed test failed", tier: "poor", reasoning: `${error} Check your connection and run it again.` };
  }

  if (rttMs === null || downloadMbps === null) {
    return {
      label: "Run the speed test to see your verdict",
      tier: "good",
      reasoning: "We need measured RTT and download speed to rate your connection.",
    };
  }

  const connectionTag = effectiveType ? ` on ${effectiveType}` : "";

  if (downloadMbps >= 25 && rttMs < 50) {
    return {
      label: "Excellent — handles 4K streaming and video calls easily",
      tier: "excellent",
      reasoning: `Measured ${downloadMbps.toFixed(2)} Mbps and ${rttMs.toFixed(1)} ms RTT${connectionTag}.`,
    };
  }

  if (downloadMbps >= 10 && rttMs < 100) {
    return {
      label: "Good — reliable for HD video calls and streaming",
      tier: "good",
      reasoning: `Measured ${downloadMbps.toFixed(2)} Mbps and ${rttMs.toFixed(1)} ms RTT${connectionTag}.`,
    };
  }

  if (downloadMbps >= 3 && rttMs < 200) {
    return {
      label: "Fair — OK for browsing and SD video, video calls may lag",
      tier: "fair",
      reasoning: `Measured ${downloadMbps.toFixed(2)} Mbps and ${rttMs.toFixed(1)} ms RTT${connectionTag}.`,
    };
  }

  return {
    label: "Poor — expect buffering and dropped calls",
    tier: "poor",
    reasoning: `Measured ${downloadMbps.toFixed(2)} Mbps and ${rttMs.toFixed(1)} ms RTT${connectionTag}, which is below smooth call/streaming targets.`,
  };
}

