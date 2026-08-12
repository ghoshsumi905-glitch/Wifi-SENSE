import { useEffect, useState } from "react";

// Scaffold hook for chart-ready RSSI history tracking; not wired yet because the current history flow is inline in App.tsx.
export function useSignalHistory(networkId, networks = []) {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (!networkId) {
      setHistory([]);
      return;
    }

    const targetNetwork = networks.find((network) => network.id === networkId);

    if (!targetNetwork) {
      setHistory([]);
      return;
    }

    setHistory((previousHistory) => {
      const nextHistory = [
        ...previousHistory,
        {
          timestamp: Date.now(),
          rssi: targetNetwork.rssi,
        },
      ];

      return nextHistory.slice(-30);
    });
  }, [networkId, networks]);

  return history;
}

export default useSignalHistory;
