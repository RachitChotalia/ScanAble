/**
 * Custom check for WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum) (Level AA)
 * Evaluates whether fixed/sticky headers or footers overlap focused/interactive components.
 */
export const focusObscuredScript = `
(() => {
  const issues = [];
  const fixedElements = Array.from(document.querySelectorAll('*')).filter(el => {
    const s = window.getComputedStyle(el);
    return (s.position === 'fixed' || s.position === 'sticky') && (s.display !== 'none') && el.offsetHeight > 40;
  });

  if (fixedElements.length === 0) return [];

  const focusables = Array.from(document.querySelectorAll('input, button, select, textarea, a[href]')).slice(0, 30);

  for (const focusable of focusables) {
    const fRect = focusable.getBoundingClientRect();
    if (fRect.width === 0 || fRect.height === 0) continue;

    for (const fixed of fixedElements) {
      if (fixed.contains(focusable)) continue;
      const fixRect = fixed.getBoundingClientRect();

      // Check if fixed element obscures the focusable element coordinates
      const isOverlapping = !(
        fRect.right < fixRect.left ||
        fRect.left > fixRect.right ||
        fRect.bottom < fixRect.top ||
        fRect.top > fixRect.bottom
      );

      if (isOverlapping) {
        let selector = focusable.tagName.toLowerCase();
        if (focusable.id) selector += '#' + focusable.id;

        issues.push({
          ruleId: 'wcag22-focus-not-obscured',
          wcagCriterion: '2.4.11 Focus Not Obscured (Minimum)',
          wcagLevel: 'AA',
          principle: 'Operable',
          impact: 'serious',
          status: 'failed',
          description: 'Focusable element is obscured by fixed/sticky overlay element (' + fixed.tagName.toLowerCase() + ').',
          help: 'Ensure interactive elements are not hidden beneath sticky headers, footers, or non-modal overlays when scrolled.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html',
          html: focusable.outerHTML.substring(0, 300),
          target: selector,
          failureSummary: 'Element is positioned under fixed overlay (' + fixed.tagName.toLowerCase() + '), violating WCAG 2.2 2.4.11.',
          explanation: 'When keyboard users tab through the page, fixed headers can obscure focused controls if scroll-margin-top or proper padding is omitted.',
          whyItMatters: 'Keyboard users cannot see where focus is located when sticky banners cover the active control.',
          correctedCode: '/* Add scroll-margin or scroll-padding to root */\\nhtml {\\n  scroll-padding-top: ' + Math.round(fixRect.height + 16) + 'px;\\n}\\n' + selector + ':focus-visible {\\n  scroll-margin-top: ' + Math.round(fixRect.height + 16) + 'px;\\n}',
          verification: 'Tab through the page and verify focused inputs never slide under sticky headers.',
        });
        if (issues.length >= 3) break;
      }
    }
    if (issues.length >= 3) break;
  }
  return issues;
})()
`;
