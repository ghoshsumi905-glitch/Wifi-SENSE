import { useEffect, useState } from "react";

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
