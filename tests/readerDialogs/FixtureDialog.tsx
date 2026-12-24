import type { PropsWithChildren } from 'react';

import type { BookDialogMode } from '@active-book/types';

import type { WindowTarget } from '../../src/store/windows';

import { DialogMedia } from '../../src/components/DialogMedia';
import { StoryDialog } from '../../src/components/StoryDialog';
import { useStoryWindowDialog } from '../../src/components/StoryWindowHost/hooks';

type FixtureDialogProps = PropsWithChildren<{
  target: WindowTarget | undefined;
  title: string;
  mode?: BookDialogMode;
}>;

export const FixtureDialog = ({
  target,
  title,
  mode = 'default',
  children,
}: FixtureDialogProps) => {
  const { dialogProps, isCurrentWindow } = useStoryWindowDialog(target);

  return (
    <StoryDialog {...dialogProps} title={title} mode={mode}>
      <DialogMedia key={target?.instanceId} isMedia={mode === 'media'} isCurrentWindow={isCurrentWindow}>
        {children}
      </DialogMedia>
    </StoryDialog>
  );
};
