/**
 * Custom check for WCAG 2.2 SC 2.5.8 Target Size (Minimum) (Level AA)
 * Evaluates boundingClientRect of interactive elements (buttons, links, inputs).
 * Requirement: Pointer targets must be at least 24x24 CSS pixels or have 24px spacing diameter.
 */
export const targetSizeScript = `
(() => {
  const issues = [];
  const interactiveSelectors = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="radio"]';
  const elements = Array.from(document.querySelectorAll(interactiveSelectors));

  for (const el of elements) {
    // Skip hidden or invisible elements
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

    // Skip inline text links (exempted under WCAG 2.2 2.5.8 Inline Exception)
    if (el.tagName === 'A' && el.parentElement && window.getComputedStyle(el.parentElement).display === 'inline') {
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;

    // Check if both width and height are below 24px
    if (rect.width < 24 || rect.height < 24) {
      // Calculate selector
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += '#' + el.id;
      else if (el.className && typeof el.className === 'string') selector += '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.');

      issues.push({
        ruleId: 'wcag22-target-size',
        wcagCriterion: '2.5.8 Target Size (Minimum)',
        wcagLevel: 'AA',
        principle: 'Operable',
        impact: 'moderate',
        status: 'failed',
        description: 'Interactive element has target size of ' + Math.round(rect.width) + 'x' + Math.round(rect.height) + 'px, which is under the 24x24px minimum.',
        help: 'Ensure touch targets are at least 24 by 24 CSS pixels or have sufficient padding/spacing.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
        html: el.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Target size (' + Math.round(rect.width) + 'x' + Math.round(rect.height) + 'px) is less than the 24x24px minimum threshold.',
        explanation: 'WCAG 2.2 SC 2.5.8 requires pointer targets to have an area of at least 24 by 24 CSS pixels so users with motor tremors or mobile device users can activate them without misclicks.',
        whyItMatters: 'Small click/tap targets cause frustration and accidental mis-clicks for motor-impaired users and mobile users.',
        correctedCode: '/* In CSS: increase min-width & min-height or padding */\\n' + selector + ' {\\n  min-width: 24px;\\n  min-height: 24px;\\n  padding: 6px 12px;\\n  display: inline-flex;\\n  align-items: center;\\n  justify-content: center;\\n}',
        verification: 'Inspect element in DevTools computed tab and confirm both width and height measure >= 24px.',
      });
      if (issues.length >= 5) break; // Limit per-page to prevent flood
    }
  }
  return issues;
})()
`;
