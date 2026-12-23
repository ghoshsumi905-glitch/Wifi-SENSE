import { useEffect, useState } from "react";
import { withTimeout } from "../utils/withTimeout";

const LOOKUP_TIMEOUT_MS = 5000;

interface IpWhoIsResponse {
  success?: boolean;
  ip?: string;
  city?: string;
  region?: string;
  country?: string;
  connection?: {
    isp?: string;
  };
  message?: string;
}

interface IpApiCoResponse {
  ip?: string;
  city?: string;
  region?: string;
  country_name?: string;
  country?: string;
  org?: string;
  error?: boolean;
}

interface IpInfoState {
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  isp: string | null;
  loading: boolean;
  error: string | null;
}

export function useIpInfo() {
  const [state, setState] = useState<IpInfoState>({
    ip: null,
    city: null,
    region: null,
    country: null,
    isp: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    const getJson = <T,>(url: string) =>
      withTimeout(LOOKUP_TIMEOUT_MS, controller.signal, async (signal) => {
        const response = await fetch(url, { cache: "no-store", signal });
        return response.ok ? ((await response.json()) as T) : null;
      });

    const fromIpWhoIs = async (): Promise<Omit<IpInfoState, "loading" | "error"> | null> => {
      try {
        const payload = await getJson<IpWhoIsResponse>("https://ipwho.is/");
        if (!payload?.success) return null;

        return {
          ip: payload.ip ?? null,
          city: payload.city ?? null,
          region: payload.region ?? null,
          country: payload.country ?? null,
          isp: payload.connection?.isp ?? null,
        };
      } catch {
        return null;
      }
    };

    const fromIpApiCo = async (): Promise<Omit<IpInfoState, "loading" | "error"> | null> => {
      try {
        const payload = await getJson<IpApiCoResponse>("https://ipapi.co/json/");
        if (!payload || payload.error || !payload.ip) return null;

        return {
          ip: payload.ip ?? null,
          city: payload.city ?? null,
          region: payload.region ?? null,
          country: payload.country_name ?? payload.country ?? null,
          isp: payload.org ?? null,
        };
      } catch {
        return null;
      }
    };

    const fetchIpInfo = async () => {
      const providers = [fromIpWhoIs, fromIpApiCo];

      for (const provider of providers) {
        const result = await provider();
        if (!result) continue;
        if (controller.signal.aborted) return;

        setState({
          ...result,
          loading: false,
          error: null,
        });
        return;
      }

      if (controller.signal.aborted) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        error: "Location lookup unavailable (rate-limited or blocked by network)",
      }));
    };

    fetchIpInfo();

    return () => {
      controller.abort();
    };
  }, []);

  return state;
}
