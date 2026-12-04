export const readLocalBorderBox = (
  style: CSSStyleDeclaration,
  observedSize?: ResizeObserverSize,
) => {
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
    const paddingWidth = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const paddingHeight = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const borderWidth = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const borderHeight = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);

    width += paddingWidth + borderWidth;
    height += paddingHeight + borderHeight;
  }

  return { width, height };
};
