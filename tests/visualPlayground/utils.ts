import type { JsonObject } from '@active-book/types';

type NumberParameter = {
  name: string;
  fallback: number;
};

type StringParameter = {
  name: string;
  fallback: string;
};

export const numberParam = (params: JsonObject, { name, fallback }: NumberParameter) => {
  const value = params[name];

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  return fallback;
};

export const stringParam = (params: JsonObject, { name, fallback }: StringParameter) => {
  const value = params[name];

  if (typeof value === 'string') {
    return value;
  }

  return fallback;
};
