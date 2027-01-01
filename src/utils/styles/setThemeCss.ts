import type { ThemeOptions } from '@types';

import { getThemeCssVariables } from './getThemeCssVariables';
import { setCssVariable } from './setCssVariable';

export const setThemeCss = (theme: string, themes: Record<string, ThemeOptions>) => {
  const variables = getThemeCssVariables(themes[theme]);

  for (const [name, value] of Object.entries(variables)) {
    setCssVariable(name, value);
  }
};
