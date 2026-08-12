const ssidPool = [
  "NETGEAR-5G-24X",
  "Office_WiFi_Guest",
  "Xfinity_A1B2",
  "HomeLink_2G",
  "Cortland-Office",
  "SkyNet_Pro",
  "BreezeGuest_59",
  "GuestNet_Studio",
  "WiFi-Alpha-5",
  "Fios_24_Stable",
  "Northside_Office",
  "MetroWave_422",
  "SignalHub_5G",
  "Cedar_Residence",
  "Dwell_Visitor",
  "Apex_Labs_24",
];

const securityPool = ["WPA3", "WPA2", "Open"];

const twoPointFourChannels = Array.from({ length: 11 }, (_, index) => index + 1);
const fiveGigahertzChannels = [36, 40, 44, 48, 149, 153, 157, 161, 165];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function toMacAddress() {
  return Array.from({ length: 6 }, () =>
    randomInt(0, 255).toString(16).padStart(2, "0"),
  ).join(":");
}

function getWeightedRssi() {
  const roll = Math.random();

  if (roll < 0.2) {
    return randomInt(-30, -50);
  }

  if (roll < 0.7) {
    return randomInt(-51, -70);
  }

  return randomInt(-71, -90);
}

export function generateMockNetworks(count = 8) {
  const normalizedCount = Math.max(0, Math.floor(Number(count) || 0));

  return Array.from({ length: normalizedCount }, (_, index) => {
    const frequency = Math.random() < 0.58 ? "2.4GHz" : "5GHz";
    const channelPool = frequency === "2.4GHz" ? twoPointFourChannels : fiveGigahertzChannels;
    const security = securityPool[randomInt(0, securityPool.length - 1)];
    const ssid = ssidPool[(index + randomInt(0, ssidPool.length - 1)) % ssidPool.length];

    return {
      id: `wifi-${Date.now()}-${index}-${Math.random().toString(16).slice(2, 10)}`,
      ssid,
      rssi: getWeightedRssi(),
      frequency,
      channel: channelPool[randomInt(0, channelPool.length - 1)],
      security,
      bssid: toMacAddress(),
    };
  });
}
