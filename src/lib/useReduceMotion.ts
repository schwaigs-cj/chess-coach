import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether Reduce Motion is on. Null until the device has answered. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((on) => live && setReduce(on));
    return () => {
      live = false;
    };
  }, []);
  return reduce;
}
