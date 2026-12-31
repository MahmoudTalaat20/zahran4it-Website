import { afterNextRender, DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

type RevealDirection = 'left' | 'right' | 'up' | '';

@Directive({ selector: '[homeReveal]' })
export class HomeRevealDirective {
  readonly direction = input<RevealDirection>('', { alias: 'homeReveal' });

  constructor() {
    const element = inject(ElementRef<HTMLElement>).nativeElement;
    const destroy = inject(DestroyRef);

    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined' || !element.animate) return;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (reducedMotion.matches) return;

      let animation: Animation | undefined;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        if (reducedMotion.matches || element.contains(document.activeElement)) return;

        const compact = window.matchMedia('(max-width: 767px)').matches;
        const distance = compact ? 24 : 76;
        const direction = this.direction();
        const from = direction === 'left'
          ? `translateX(${distance}px)`
          : direction === 'right'
            ? `translateX(-${distance}px)`
            : 'translateY(18px)';

        // Keep SSR content visible until entering the viewport.
        animation = element.animate([
          { opacity: 0, transform: from },
          { opacity: 1, transform: 'none' },
        ], {
          duration: compact ? 420 : 560,
          easing: 'cubic-bezier(.22, 1, .36, 1)',
        });
      }, { threshold: 0 });

      const onMotionChange = () => {
        if (reducedMotion.matches) {
          observer.disconnect();
          animation?.cancel();
        }
      };

      observer.observe(element);
      reducedMotion.addEventListener('change', onMotionChange);
      destroy.onDestroy(() => {
        observer.disconnect();
        animation?.cancel();
        reducedMotion.removeEventListener('change', onMotionChange);
      });
    });
  }
}
