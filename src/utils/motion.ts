export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export const PAGE_TRANSITION = {
  duration: 0.24,
  ease: EDITORIAL_EASE,
};

export const SPRING_INDICATOR = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};
