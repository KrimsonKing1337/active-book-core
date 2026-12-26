// font-size || line-height
export const getNewValueForNarrativeTextStyle = (currentValue: number, isMoreAction: boolean) => {
  const step = 25;
  let limit = 75;

  if (isMoreAction) {
    limit = 150;
  }

  let newValue;

  if (isMoreAction) {
    newValue = currentValue + step;

    if (newValue >= limit) {
      return limit;
    }
  } else {
    newValue = currentValue - step;

    if (newValue <= limit) {
      return limit;
    }
  }

  return newValue;
};
