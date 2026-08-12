export function getSignalQuality(rssi) {
  if (rssi >= -50) {
    return {
      label: "Excellent",
      color: "#22C55E",
      bars: 5,
    };
  }

  if (rssi <= -71) {
    return {
      label: "Weak",
      color: "#EF4444",
      bars: 1,
    };
  }

  return {
    label: "Fair",
    color: "#F59E0B",
    bars: 3,
  };
}

export function getChannelCongestion(networks) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return [];
  }

  const channelMap = networks.reduce((accumulator, network) => {
    const channel = Number(network.channel);
    accumulator[channel] = (accumulator[channel] ?? 0) + 1;
    return accumulator;
  }, {});

  const maxCount = Math.max(...Object.values(channelMap), 1);

  return Object.entries(channelMap)
    .map(([channel, count]) => ({
      channel: Number(channel),
      count,
      score: Math.min(100, Math.round((count / maxCount) * 100)),
    }))
    .sort((left, right) => left.channel - right.channel);
}

export function getAverageSignal(networks) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return 0;
  }

  const total = networks.reduce((sum, network) => sum + Number(network.rssi || 0), 0);
  return total / networks.length;
}
