import { useCallback, useState } from "react";

const LATENCY_ENDPOINT = "/robots.txt";
const DOWNLOAD_ENDPOINT = "https://speed.cloudflare.com/__down?bytes=1000000";

function toRounded(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function measureLatencyMs() {
  const samples: number[] = [];

  for (let i = 0; i < 3; i += 1) {
    const start = performance.now();
    await fetch(`${LATENCY_ENDPOINT}?t=${Date.now()}-${i}`, { cache: "no-store" });
    samples.push(performance.now() - start);
  }

  if (samples.length === 0) return null;
  const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  return toRounded(avg, 1);
}

async function measureDownloadMbps() {
  const start = performance.now();
  const response = await fetch(`${DOWNLOAD_ENDPOINT}&t=${Date.now()}`, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Throughput test failed with status ${response.status}`);
  }

  const blob = await response.blob();
  const elapsedSeconds = (performance.now() - start) / 1000;
  if (elapsedSeconds <= 0) return null;

  const megaBits = (blob.size * 8) / 1_000_000;
  return toRounded(megaBits / elapsedSeconds, 2);
}

export function useLiveSpeedTest() {
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [downloadMbps, setDownloadMbps] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);

  const runTest = useCallback(async () => {
    setTesting(true);

    try {
      const [latencyResult, throughputResult] = await Promise.allSettled([
        measureLatencyMs(),
        measureDownloadMbps(),
      ]);

      setRttMs(latencyResult.status === "fulfilled" ? latencyResult.value : null);
      setDownloadMbps(throughputResult.status === "fulfilled" ? throughputResult.value : null);
    } finally {
      setTesting(false);
    }
  }, []);

  return {
    rttMs,
    downloadMbps,
    testing,
    runTest,
  };
}

