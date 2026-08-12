import { useEffect, useState } from "react";

import { generateMockNetworks } from "../utils/mockNetworks";

// Scaffold hook for future modularization of scan simulation logic; currently App.tsx owns live network updates.
function clampRssi(rssi) {
  return Math.min(-30, Math.max(-90, rssi));
}

export function useNetworkScanner() {
  const [networks, setNetworks] = useState(() => generateMockNetworks(8));
  const [isScanning, setIsScanning] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(Date.now());

  useEffect(() => {
    setIsScanning(true);

    const intervalId = globalThis.setInterval(() => {
      setNetworks((currentNetworks) =>
        (currentNetworks || []).map((network) => {
          const drift = Math.floor(Math.random() * 11) - 5;
          const finalDrift = drift === 0 ? (Math.random() < 0.5 ? -1 : 1) : drift;

          return {
            ...network,
            rssi: clampRssi(network.rssi + finalDrift),
          };
        }),
      );

      setLastUpdated(Date.now());
    }, 3000);

    return () => {
      globalThis.clearInterval(intervalId);
    };
  }, []);

  return {
    networks,
    isScanning,
    lastUpdated,
  };
}

export default useNetworkScanner;
