import { mainSelectors } from '@store/main';
import { configSelectors } from '@store/config';

import type { DeviceDriver } from '@controllers/hardwareEffects/hooks';

import {
  canUseVibration,
  startVibration,
  createVibrationClient,
  getVibrationStopSignal,
} from '@utils/effects/vibration';

export const getDeviceDriver = (): DeviceDriver => {
  const available: DeviceDriver['available'] = (state) => {
    const isAvailable = mainSelectors.isVibrationAvailable(state);

    return isAvailable ?? canUseVibration();
  };

  const start: DeviceDriver['start'] = (pulse, options) => {
    const { duration = 0, canStart } = options;

    return startVibration(pulse, {
      duration,
      canStart,
    });
  };

  return {
    enabled: configSelectors.vibration,
    available,
    createClient: createVibrationClient,
    start,
    stopSignal: getVibrationStopSignal,
  };
};
