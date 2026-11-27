import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import { EvaporatorCanvas } from './EvaporatorCanvas';
import { EvaporatorSvg, type EvaporatorViewProps } from './EvaporatorSvg';

export function EvaporatorStage(props: Omit<EvaporatorViewProps, 'isDark'>) {
  const reducedMotion = useReducedMotion();
  const colors = useThemeColors();
  const forceSvg =
    typeof window !== 'undefined' &&
    (window.location.search.includes('nowebgl') || window.location.hash.includes('nowebgl'));

  const isDark = colors.dark;

  return (
    <div
      className="flex h-full w-[calc(100%-var(--side-w,0px))] items-center justify-center p-2 sm:p-4"
      data-testid="evaporator-stage"
      data-renderer={forceSvg || reducedMotion ? 'svg' : 'canvas'}
    >
      <div className="aspect-[960/520] max-h-full w-full max-w-[980px] overflow-hidden rounded-2xl border border-line/60 shadow-lg">
        {forceSvg || reducedMotion ? (
          <EvaporatorSvg {...props} isDark={isDark} />
        ) : (
          <EvaporatorCanvas {...props} isDark={isDark} />
        )}
      </div>
    </div>
  );
}
