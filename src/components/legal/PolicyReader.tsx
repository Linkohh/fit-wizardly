import { ArrowLeft, ArrowUp, ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { ANDROID_BACK_EVENT } from '@/lib/androidBack';
import { DraftNotice, PolicySections } from './PolicySections';
import { PRIVACY_SECTIONS, TERMS_SECTIONS, usePolicyText } from './policyData';
import './policyReader.css';

export type PolicyKind = 'terms' | 'privacy';

interface ReaderProps {
  kind: PolicyKind;
  title: string;
  onBack: () => void;
}

// Anchor to the paragraph being read when the fold changes line wrapping.
function useReadingPosition() {
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const pane = viewport.current;
    if (!pane || typeof ResizeObserver === 'undefined') return;
    const blocks = Array.from(pane.querySelectorAll<HTMLElement>('h3, p, li'));
    let width = pane.clientWidth;
    let anchor: HTMLElement | undefined;
    let fraction = 0;
    function remember() {
      if (!pane || pane.clientWidth !== width) return;
      const top = pane.getBoundingClientRect().top;
      anchor = blocks.find(block => block.getBoundingClientRect().bottom > top);
      if (anchor) fraction = (top - anchor.getBoundingClientRect().top) / anchor.offsetHeight;
    }
    const observer = new ResizeObserver(() => {
      if (width === pane.clientWidth) return;
      width = pane.clientWidth;
      if (!anchor) return;
      const delta = anchor.getBoundingClientRect().top - pane.getBoundingClientRect().top;
      pane.scrollTop += delta + fraction * anchor.offsetHeight;
    });
    observer.observe(pane);
    pane.addEventListener('scroll', remember);
    return () => {
      observer.disconnect();
      pane.removeEventListener('scroll', remember);
    };
  }, []);
  return viewport;
}

export function PolicyReader({ kind, title, onBack }: ReaderProps) {
  const { t } = useTranslation();
  const text = usePolicyText();
  const viewport = useReadingPosition();
  const heading = useRef<HTMLHeadingElement>(null);
  const sections = kind === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const jump = t('consent.reader_jump', 'Jump to a section');

  useLayoutEffect(() => {
    heading.current?.focus();
    function handleBack(event: Event) {
      event.preventDefault();
      onBack();
    }
    window.addEventListener(ANDROID_BACK_EVENT, handleBack);
    return () => window.removeEventListener(ANDROID_BACK_EVENT, handleBack);
  }, [onBack]);

  function goToSection(id: string) {
    const target = document.getElementById('reader-' + id + '-title');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'start' });
  }

  return (
    <div className="flex h-full flex-col text-foreground [overflow-wrap:anywhere]">
      <header className="flex max-h-[45%] flex-wrap items-center gap-x-3 gap-y-1 overflow-y-auto border-b px-4 py-3 sm:px-7">
        <button type="button" onClick={onBack} className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-primary/10 px-3 font-semibold">
          <ArrowLeft size={18} aria-hidden /> {t('consent.reader_back', 'Back')}
        </button>
        <h2 ref={heading} tabIndex={-1} className="min-w-0 flex-[1_1_8em] text-[1.375rem] font-bold leading-tight outline-none sm:text-2xl">{title}</h2>
      </header>
      <div ref={viewport} role="region" aria-label={title} tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[min(1.25rem,5vw)] sm:px-8">
        <div className="mx-auto max-w-[68ch] space-y-6 py-5">
          <div className="relative flex min-h-12 items-center justify-between gap-2 rounded-xl border border-primary/40 bg-background px-4 py-2 font-semibold focus-within:ring-2 focus-within:ring-ring">
            <span aria-hidden>{jump}</span>
            <ChevronDown aria-hidden className="shrink-0 text-primary" />
            <select aria-label={jump} value="" onChange={event => goToSection(event.currentTarget.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              <option value="" disabled>{jump}</option>
              {sections.map(section => <option key={section.id} value={section.id}>{text(section.title)}</option>)}
            </select>
          </div>
          <div className="policy-reader">
            <DraftNotice />
            <PolicySections sections={sections} prefix="reader-" />
          </div>
          <button type="button" className="mx-auto flex min-h-11 items-center gap-2 rounded-full bg-primary/10 px-5 font-semibold"
            onClick={() => {
              if (viewport.current) viewport.current.scrollTop = 0;
              heading.current?.focus();
            }}>
            <ArrowUp size={18} aria-hidden /> {t('consent.reader_top', 'Back to top')}
          </button>
        </div>
      </div>
    </div>
  );
}
