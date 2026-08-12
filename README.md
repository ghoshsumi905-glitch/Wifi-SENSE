# WiFiSENSE

WiFiSense turns raw connection diagnostics into a plain-English verdict on whether your network can support what you're trying to do.

## Live Demo

https://wifi-sense.vercel.app

## What's Real vs Simulated

- **Live Data card (top):** 100% real data from the current visitor's actual device and network.
- **Nearby Networks section:** a clearly labeled simulation that demonstrates how multi-access-point monitoring can look at scale.

## Tech Stack

- React
- TypeScript
- Vite
- Recharts
- Deployed on Vercel

## How It Works

- Uses the browser `navigator.connection` API (when supported) for effective type, downlink, and RTT.
- Runs a live speed test using `fetch` timing to estimate latency and download throughput.
- Resolves IP/ISP/location using `ipwho.is`, with `ipapi.co` as fallback.

## Local Setup

```bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install
npm run dev
```

## Known Limitations

- Browsers cannot read Wi-Fi RSSI directly due to OS-level restrictions (this is expected behavior, not a bug).
- `navigator.connection` is not supported in Safari/iOS, so those fields may show as unsupported.

## Screenshot / GIF

<!-- Add project screenshot or demo GIF here -->

