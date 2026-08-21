/**
 * Custom check for WCAG 2.2 SC 3.2.6 Consistent Help (Level A)
 * Checks presence and placement of help mechanisms (Contact Us, FAQ, Help Center, Chatbot).
 */
export const consistentHelpScript = `
(() => {
  const issues = [];
  const helpLinks = Array.from(document.querySelectorAll('a[href*="help"], a[href*="contact"], a[href*="support"], a[href*="faq"], [aria-label*="help" i], [aria-label*="support" i], [role="complementary"] [aria-label*="chat" i]'));

  // Ensure help mechanisms are located inside consistent semantic landmarks (e.g. footer, nav, header)
  for (const help of helpLinks) {
    const parentLandmark = help.closest('header, nav, footer, aside, [role="banner"], [role="navigation"], [role="contentinfo"]');
    if (!parentLandmark) {
      let selector = help.tagName.toLowerCase();
      if (help.id) selector += '#' + help.id;

      issues.push({
        ruleId: 'wcag22-consistent-help',
        wcagCriterion: '3.2.6 Consistent Help',
        wcagLevel: 'A',
        principle: 'Understandable',
        impact: 'minor',
        status: 'manual_review',
        description: 'Help mechanism is placed outside standard header/nav/footer landmarks. Verify consistent placement across pages.',
        help: 'Place repeated help mechanisms (contact info, support links, self-help) in the same structural landmark across all pages.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html',
        html: help.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Help link/widget is outside standard semantic containers.',
        explanation: 'WCAG 3.2.6 ensures help mechanisms appear in the same relative order across pages so users can reliably locate support.',
        whyItMatters: 'Users with cognitive impairments need predictable locations to find customer service and guidance.',
        correctedCode: '<footer role="contentinfo">\\n  <div class="support-links">\\n    <a href="/help">Help Center</a>\\n    <a href="/contact">Contact Support</a>\\n  </div>\\n</footer>',
        verification: 'Check 3 different pages on the site and verify help links remain in the identical header/footer section.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;
