/**
 * Custom check for WCAG 2.2 SC 2.4.13 Focus Appearance (Level AAA)
 * Evaluates focus outlines on interactive controls.
 */
export const focusAppearanceScript = `
(() => {
  const issues = [];
  const buttonsAndLinks = Array.from(document.querySelectorAll('button, a[href], input')).slice(0, 15);

  for (const el of buttonsAndLinks) {
    const style = window.getComputedStyle(el);
    // Check if author explicitly disabled outline without alternative
    if (style.outlineStyle === 'none' || style.outlineWidth === '0px') {
      const boxShadow = style.boxShadow;
      const border = style.borderWidth;
      const hasFocusStyles = boxShadow !== 'none' || border !== '0px';

      if (!hasFocusStyles) {
        let selector = el.tagName.toLowerCase();
        if (el.id) selector += '#' + el.id;

        issues.push({
          ruleId: 'wcag22-focus-appearance',
          wcagCriterion: '2.4.13 Focus Appearance',
          wcagLevel: 'AAA',
          principle: 'Operable',
          impact: 'minor',
          status: 'failed',
          description: 'Element disables default focus outline with no replacement focus indicator styling.',
          help: 'Provide a visible focus indicator with at least 2px thickness and 3:1 contrast ratio against the background.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html',
          html: el.outerHTML.substring(0, 300),
          target: selector,
          failureSummary: 'outline is set to none or 0px without replacement box-shadow or border.',
          explanation: 'WCAG 2.4.13 requires a distinct focus appearance enclosing the component with sufficient thickness and contrast.',
          whyItMatters: 'Without high-contrast focus rings, keyboard navigators lose track of where they are on the page.',
          correctedCode: selector + ':focus-visible {\\n  outline: 2px solid #0066FF;\\n  outline-offset: 2px;\\n}',
          verification: 'Tab to the element and confirm a clear 2px outline is drawn around the element boundaries.',
        });
        if (issues.length >= 2) break;
      }
    }
  }
  return issues;
})()
`;
