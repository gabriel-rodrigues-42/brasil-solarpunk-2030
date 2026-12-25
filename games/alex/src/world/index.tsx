import React from 'react';
import { AbsurdCartorio } from './chapters/AbsurdCartorio';
import { BrasiliaPlaza } from './chapters/BrasiliaPlaza';
import { ConstructionViaduct } from './chapters/ConstructionViaduct';
import { CorporateFactory } from './chapters/CorporateFactory';
import { FloodedStreet } from './chapters/FloodedStreet';
import { InfluencerStudio } from './chapters/InfluencerStudio';
import { LaundryHub } from './chapters/LaundryHub';
import { normalizeChapter, type ChapterId, type WorldProps } from './types';

export type { ChapterId, WorldProps };

/**
 * Handcrafted Brazilian textile-fantasy miniature diorama environments
 * for Alex e as Meias-Verdades.
 */
export const World: React.FC<WorldProps> = ({ chapter, time }) => {
  const safeTime = Number.isFinite(time) ? time : 0;
  const active: ChapterId = normalizeChapter(chapter);

  switch (active) {
    case 0:
      return <LaundryHub time={safeTime} />;
    case 1:
      return <ConstructionViaduct time={safeTime} />;
    case 2:
      return <AbsurdCartorio time={safeTime} />;
    case 3:
      return <FloodedStreet time={safeTime} />;
    case 4:
      return <InfluencerStudio time={safeTime} />;
    case 5:
      return <CorporateFactory time={safeTime} />;
    case 6:
      return <BrasiliaPlaza time={safeTime} />;
  }
};
