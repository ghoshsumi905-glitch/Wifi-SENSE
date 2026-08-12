import { useEffect, useState } from "react";

interface IpApiResponse {
  query?: string;
  city?: string;
  regionName?: string;
  country?: string;
  isp?: string;
  org?: string;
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
    let cancelled = false;

    const fetchIpInfo = async () => {
      try {
        const response = await fetch("https://ip-api.com/json/", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`IP lookup failed with status ${response.status}`);
        }

        const payload = (await response.json()) as IpApiResponse;
        if (cancelled) return;

        setState({
          ip: payload.query ?? null,
          city: payload.city ?? null,
          region: payload.regionName ?? null,
          country: payload.country ?? null,
          isp: payload.isp ?? payload.org ?? null,
          loading: false,
          error: null,
        });
      } catch (error) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Unable to fetch IP information.",
        }));
      }
    };

    fetchIpInfo();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

