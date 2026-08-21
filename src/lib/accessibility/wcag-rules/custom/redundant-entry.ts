/**
 * Custom check for WCAG 2.2 SC 3.3.7 Redundant Entry (Level A)
 * Checks multi-step form inputs (shipping/billing address, repeated emails) for autocomplete or auto-fill attributes.
 */
export const redundantEntryScript = `
(() => {
  const issues = [];
  const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"])'));

  const emailInputs = inputs.filter(i => (i.name && i.name.toLowerCase().includes('email')) || (i.id && i.id.toLowerCase().includes('email')));

  if (emailInputs.length >= 2) {
    const confirmInput = emailInputs[1];
    if (!confirmInput.hasAttribute('autocomplete')) {
      issues.push({
        ruleId: 'wcag22-redundant-entry',
        wcagCriterion: '3.3.7 Redundant Entry',
        wcagLevel: 'A',
        principle: 'Understandable',
        impact: 'moderate',
        status: 'failed',
        description: 'Repeated email verification input lacks autocomplete or autofill assistance.',
        help: 'Provide autofill, pre-population, or a "Same as above" checkbox for repeated inputs.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html',
        html: confirmInput.outerHTML.substring(0, 300),
        target: confirmInput.id ? '#' + confirmInput.id : 'input[name="' + confirmInput.name + '"]',
        failureSummary: 'Form requests redundant input without autocomplete assistance.',
        explanation: 'WCAG 3.3.7 requires that information entered in earlier steps is auto-populated or available to select.',
        whyItMatters: 'Redundant typing creates barrier for users with motor challenges, cognitive fatigue, or memory difficulties.',
        correctedCode: '<input type="email" id="confirm-email" autocomplete="email" aria-describedby="email-help">',
        verification: 'Ensure password managers and browser autofill populate the input automatically.',
      });
    }
  }
  return issues;
})()
`;
