export const readLocalBorderBox = (style: CSSStyleDeclaration, observedSize?: ResizeObserverSize) => {
  if (observedSize) {
    const { inlineSize, blockSize } = observedSize;

    if (style.writingMode.startsWith('horizontal-')) {
      return { width: inlineSize, height: blockSize };
    }

    return { width: blockSize, height: inlineSize };
  }

  // Before the first observation, resolved CSS sizes are in untransformed layout coordinates.
  let width = parseFloat(style.width);
  let height = parseFloat(style.height);

  if (style.boxSizing !== 'border-box') {
    width += parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
      + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    height += parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
      + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  }

  return { width, height };
};
