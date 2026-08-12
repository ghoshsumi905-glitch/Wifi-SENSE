export function getSecurityDistribution(networks) {
  if (!Array.isArray(networks)) {
    return [];
  }

  const distribution = {
    WPA3: 0,
    WPA2: 0,
    Open: 0,
  };

  networks.forEach((network) => {
    if (distribution[network.security] !== undefined) {
      distribution[network.security] += 1;
    }
  });

  return Object.entries(distribution).map(([name, value]) => ({
    name,
    value,
  }));
}

export function getStrongestNetwork(networks) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return null;
  }

  return networks.reduce((bestNetwork, currentNetwork) => {
    if (!bestNetwork || currentNetwork.rssi > bestNetwork.rssi) {
      return currentNetwork;
    }

    return bestNetwork;
  }, networks[0]);
}

export function getMostCongestedChannel(networks) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return null;
  }

  const channelCounts = networks.reduce((accumulator, network) => {
    const channel = Number(network.channel);
    accumulator[channel] = (accumulator[channel] ?? 0) + 1;
    return accumulator;
  }, {});

  let mostCongestedChannel = null;
  let highestCount = -1;

  Object.entries(channelCounts).forEach(([channel, count]) => {
    const numericChannel = Number(channel);

    if (count > highestCount || (count === highestCount && (mostCongestedChannel === null || numericChannel < mostCongestedChannel))) {
      mostCongestedChannel = numericChannel;
      highestCount = count;
    }
  });

  return mostCongestedChannel;
}

export function getNetworkComparisonData(networks) {
  if (!Array.isArray(networks) || networks.length === 0) {
    return [];
  }

  return networks
    .map((network) => ({
      ssid: network.ssid,
      rssi: network.rssi,
    }))
    .sort((left, right) => right.rssi - left.rssi);
}
