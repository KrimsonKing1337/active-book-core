type HardwareResult = boolean | Promise<boolean>;

export type NativeHardware = {
  vibration?: {
    vibrate: (duration: number, signal: AbortSignal) => HardwareResult;
  };
  flashlight?: {
    isAvailable: (signal: AbortSignal) => HardwareResult;
    setEnabled: (enabled: boolean, signal: AbortSignal) => HardwareResult;
  };
};

let nativeHardware: NativeHardware | undefined;

/** The host supplies its hardware bridge before mounting the application. */
export const configureNativeHardware = (hardware: NativeHardware): void => {
  if (nativeHardware) {
    throw new Error('Native hardware is already configured');
  }

  nativeHardware = { ...hardware };
};

export const getNativeHardware = () => nativeHardware;
