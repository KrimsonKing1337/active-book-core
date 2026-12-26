import { useContext, useRef } from 'react';

import { useMediaReadiness } from '@hooks/pagePresentation/useMediaReadiness';

import { BookPresentationContext } from '@hooks/pagePresentation/context';

export type ImgProps = React.ImgHTMLAttributes<HTMLImageElement> & {
  passedRef?: React.RefObject<HTMLImageElement | null>;
  className?: string;
  src: string;
  onLoad?: () => void;
  onError?: () => void;
};

export const Img = ({
  passedRef,
  className = '',
  src,
  onLoad,
  onError,
  loading,
  ...etc
}: ImgProps) => {
  const ownRef = useRef<HTMLImageElement>(null);
  const ref = passedRef ?? ownRef;

  const bookSession = useContext(BookPresentationContext);

  // The reader waits for these images even when their slide is inactive.
  let loadingMode = loading;

  if (bookSession) {
    loadingMode = 'eager';
  }

  useMediaReadiness(ref, src);

  return (
    <img
      ref={ref}
      loading={loadingMode}
      className={className}
      src={src}
      alt=""
      onLoad={onLoad}
      onError={onError}
      {...etc}
    />
  );
};
