import { get as localStorageGet, set as localStorageSet } from '@utils/localStorage/localStorage';

const key = 'modalsWereShowed';

export enum Flags {
  usingCamera = 'usingCamera',
  swipes = 'swipes',
  inverseColor = 'inverseColor', // todo: сделать это непосредственно в книге
}

const get = (id: string, name: Flags) => {
  const modals = localStorageGet(id, key);

  if (!modals) {
    return;
  }

  return modals[name];
};

type ModalFlagUpdate = {
  name: Flags;
  value: boolean;
};

const set = (id: string, { name, value }: ModalFlagUpdate) => {
  const values = localStorageGet(id, key);

  let newValues = {
    [Flags.usingCamera]: false,
    [Flags.inverseColor]: false,
    [Flags.swipes]: false,
  };

  if (values) {
    newValues = values;
  }

  newValues[name] = value;

  localStorageSet(id, { [key]: newValues });
};

export const modalsWereShowed = {
  set,
  get,
  key,
};
