import { useCallback, useEffect, useRef, useState } from "react";
import { withTimeout } from "../utils/withTimeout";

const LATENCY_ENDPOINT = "/robots.txt";
const DOWNLOAD_ENDPOINT = "https://speed.cloudflare.com/__down?bytes=1000000";

function toRounded(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function measureLatencyMs(parent: AbortSignal) {
  const samples: number[] = [];

  for (let i = 0; i < 3; i += 1) {
    const start = performance.now();
    await withTimeout(5000, parent, async (signal) => {
      const response = await fetch(`${LATENCY_ENDPOINT}?t=${Date.now()}-${i}`, { cache: "no-store", signal });
      if (!response.ok) throw new Error(`Latency test failed with status ${response.status}`);
      await response.arrayBuffer();
    });
    samples.push(performance.now() - start);
  }

  return toRounded(samples.reduce((sum, value) => sum + value, 0) / samples.length, 1);
}

async function measureDownloadMbps(parent: AbortSignal) {
  return withTimeout(15000, parent, async (signal) => {
    const start = performance.now();
    const response = await fetch(`${DOWNLOAD_ENDPOINT}&t=${Date.now()}`, { cache: "no-store", signal });
    if (!response.ok) throw new Error(`Download test failed with status ${response.status}`);

    const blob = await response.blob();
    const elapsedSeconds = (performance.now() - start) / 1000;
    return toRounded((blob.size * 8) / 1_000_000 / elapsedSeconds, 2);
  });
}

function describeError(error: unknown) {
  if (error instanceof DOMException && error.name === "AbortError") return "The test timed out.";
  if (error instanceof TypeError) return "Network request failed. You may be offline, or the test server is blocked.";
  return error instanceof Error ? error.message : "Speed test failed.";
}

export function useLiveSpeedTest() {
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [downloadMbps, setDownloadMbps] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const runTest = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setTesting(true);
    setError(null);
    setRttMs(null);
    setDownloadMbps(null);

    try {
      // One after the other, so the download does not inflate latency.
      const latency = await measureLatencyMs(controller.signal);
      if (controller.signal.aborted) return;
      setRttMs(latency);

      const speed = await measureDownloadMbps(controller.signal);
      if (controller.signal.aborted) return;
      setDownloadMbps(speed);
    } catch (err) {
      if (!controller.signal.aborted) setError(describeError(err));
    } finally {
      if (!controller.signal.aborted) setTesting(false);
    }
  }, []);

  return { rttMs, downloadMbps, testing, error, runTest };
}
