import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';
@Directive({ selector: '[homeReveal]' })
export class HomeRevealDirective {
  constructor() {
    const element = inject(ElementRef<HTMLElement>).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
      let animation: Animation | undefined;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        if (!element.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
        animation = element.animate([{ opacity: .45, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 520, easing: 'cubic-bezier(.2,.75,.3,1)' });
      }, { threshold: .08 });
      observer.observe(element);
      destroy.onDestroy(() => { observer.disconnect(); animation?.cancel(); });
    });
  }
}
