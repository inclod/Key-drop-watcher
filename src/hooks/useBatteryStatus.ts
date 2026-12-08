import { useEffect, useState } from 'react';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export interface BatteryState {
  supported: boolean;
  levelPercent: number;
  charging: boolean;
  isLowBattery: boolean;
}

export function useBatteryStatus(): BatteryState {
  const [state, setState] = useState<BatteryState>({
    supported: false,
    levelPercent: 100,
    charging: true,
    isLowBattery: false,
  });

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') return;

    let batteryRef: BatteryManagerLike | null = null;
    let mounted = true;

    const update = () => {
      if (!mounted || !batteryRef) return;
      const pct = Math.round(batteryRef.level * 100);
      setState({
        supported: true,
        levelPercent: pct,
        charging: batteryRef.charging,
        isLowBattery: !batteryRef.charging && pct <= 20,
      });
    };

    nav.getBattery()
      .then((bat) => {
        if (!mounted) return;
        batteryRef = bat;
        update();
        bat.addEventListener('levelchange', update);
        bat.addEventListener('chargingchange', update);
      })
      .catch(() => {
        // Ignore if blocked by browser privacy policy
      });

    return () => {
      mounted = false;
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', update);
        batteryRef.removeEventListener('chargingchange', update);
      }
    };
  }, []);

  return state;
}
