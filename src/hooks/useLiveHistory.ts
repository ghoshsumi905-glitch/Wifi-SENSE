import { useEffect, useState } from "react";

type Source = { id: string; rssi: number; history: number[] };

function seed(base: number, points: number) {
  let value = base;
  const values = [base];
  while (values.length < points) {
    value = Math.max(-90, Math.min(-25, value + (Math.random() - 0.5) * 3));
    values.unshift(Math.round(value));
  }
  return values;
}

// Seeds once per network, then appends one reading per scan tick.
export function useLiveHistory(net: Source, points: number) {
  const create = () => ({ id: net.id, tick: net.history, values: seed(net.rssi, points) });
  const [state, setState] = useState(create);

  useEffect(() => {
    setState((prev) => {
      if (prev.id !== net.id) return create();
      if (prev.tick === net.history) return prev;
      return { id: net.id, tick: net.history, values: [...prev.values.slice(1), net.rssi] };
    });
  }, [net.id, net.history]);

  return state.values.map((v, i) => ({ t: `-${(points - 1 - i) * 3}s`, v }));
}
