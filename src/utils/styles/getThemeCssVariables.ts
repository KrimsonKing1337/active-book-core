import type { CSSProperties } from 'react';

import type { ThemeOptions } from '@types';

export const getThemeCssVariables = (theme: ThemeOptions) => {
  const {
    accent = 'initial',
    'on-main': onMain = 'initial',
    ...colors
  } = theme;

  const entries = Object.entries({
    ...colors,
    accent,
    'on-main': onMain,
  }).map(([name, value]) => {
    return [`--${name}`, value] as const;
  });

  return Object.fromEntries(entries) as CSSProperties & Record<`--${string}`, string>;
};
