import { useEffect, useState } from "react";

// Scaffold hook for extracting browser connection stats outside App.tsx; currently not wired into the active dashboard flow.
function getConnectionInfo() {
  if (typeof navigator === "undefined") {
    return null;
  }

  return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
}

export function useRealNetworkStats() {
  const [stats, setStats] = useState({
    effectiveType: "unknown",
    downlink: 0,
    rtt: 0,
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
  });

  useEffect(() => {
    const connection = getConnectionInfo();

    const updateStats = () => {
      setStats({
        effectiveType: connection?.effectiveType ?? "unknown",
        downlink: Number(connection?.downlink ?? 0),
        rtt: Number(connection?.rtt ?? 0),
        online: typeof navigator !== "undefined" ? navigator.onLine : true,
      });
    };

    updateStats();

    if (typeof window === "undefined") {
      return undefined;
    }

    window.addEventListener("online", updateStats);
    window.addEventListener("offline", updateStats);

    if (connection && typeof connection.addEventListener === "function") {
      connection.addEventListener("change", updateStats);
    }

    return () => {
      window.removeEventListener("online", updateStats);
      window.removeEventListener("offline", updateStats);

      if (connection && typeof connection.removeEventListener === "function") {
        connection.removeEventListener("change", updateStats);
      }
    };
  }, []);

  return stats;
}

export default useRealNetworkStats;
