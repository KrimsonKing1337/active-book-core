import type { BookDialogMode } from '@active-book/types';

/** Read-only structural view of model nodes. This does not extend the supported document schema. */
export type DialogContentNode = {
  readonly type: string;
  readonly content?: readonly DialogContentNode[];
  /** Visual content can opt into a bounded window even when it is not native media. */
  readonly fillsWindow?: boolean;
};

type Nodes = readonly DialogContentNode[];

const getSingleBlockMode = (nodes: Nodes): BookDialogMode => {
  if (nodes.length !== 1) {
    return 'default';
  }

  const node = nodes[0];

  const isNativeMedia = node.type === 'image' || node.type === 'video';

  if (node.fillsWindow ?? isNativeMedia) {
    return 'media';
  }

  return 'default';
};

export const getDialogMode = (nodes: Nodes, selectedIndex = 0): BookDialogMode => {
  if (nodes.length !== 1 || nodes[0].type !== 'carousel') {
    return getSingleBlockMode(nodes);
  }

  const slide = nodes[0].content?.[selectedIndex];

  if (!slide || slide.type !== 'carouselSlide') {
    return 'default';
  }

  return getSingleBlockMode(slide.content ?? []);
};
