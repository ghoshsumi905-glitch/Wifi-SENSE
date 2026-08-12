import { useEffect, useState } from "react";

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

    const fromIpWhoIs = async (): Promise<Omit<IpInfoState, "loading" | "error"> | null> => {
      try {
        const response = await fetch("https://ipwho.is/", { cache: "no-store" });
        if (!response.ok) return null;

        const payload = (await response.json()) as IpWhoIsResponse;
        if (!payload.success) return null;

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
        const response = await fetch("https://ipapi.co/json/", { cache: "no-store" });
        if (!response.ok) return null;

        const payload = (await response.json()) as IpApiCoResponse;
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
        if (cancelled) return;

        setState({
          ...result,
          loading: false,
          error: null,
        });
        return;
      }

      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        error: "Location lookup unavailable (rate-limited or blocked by network)",
      }));
    };

    fetchIpInfo();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
