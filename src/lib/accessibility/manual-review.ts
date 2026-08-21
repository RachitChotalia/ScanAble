import { ManualReviewItem, WCAGLevel, WCAGPrinciple } from '@/types/audit';

export const WCAG_MANUAL_REVIEW_CATALOG: ManualReviewItem[] = [
  {
    criterion: '1.3.2 Meaningful Sequence',
    level: 'A',
    principle: 'Perceivable',
    title: 'Visual vs. Programmatic Reading Order',
    whyManual: 'Automated crawlers can read the DOM hierarchy, but cannot determine whether the linear reading order maintains logical human comprehension across CSS grid, flex, and absolute positioned elements.',
    verificationSteps: [
      'Disable CSS styles in browser DevTools or use a screen reader in continuous read mode.',
      'Verify that headings, paragraphs, tables, and sidebars are read in a sequence that makes coherent sense.',
      'Check that CSS flex-direction: row-reverse or column-reverse has not inverted logical navigation order.',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html',
  },
  {
    criterion: '1.3.3 Sensory Characteristics',
    level: 'A',
    principle: 'Perceivable',
    title: 'Instructions not relying solely on shape, size, or visual location',
    whyManual: 'Natural language analysis cannot reliably evaluate whether instructional phrases (e.g. "Click the round green button on the right") provide non-visual identifiers.',
    verificationSteps: [
      'Search copy text for directional words: "left", "right", "top", "bottom", "round", "square", "green icon".',
      'Verify that every instruction also refers to the control by its text label or accessible name.',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html',
  },
  {
    criterion: '1.4.1 Use of Color',
    level: 'A',
    principle: 'Perceivable',
    title: 'Information conveys without relying solely on color hue',
    whyManual: 'Automated checks can detect color values, but cannot discern whether a form error, chart series, or link is distinguished solely by hue without icons, underlines, or text cues.',
    verificationSteps: [
      'Turn on grayscale simulation mode in browser DevTools Rendering tab.',
      'Ensure inline links within paragraphs have an underline or distinct indicator other than color alone.',
      'Verify chart legends, form validation states, and status badges include icons or textual status labels.',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html',
  },
  {
    criterion: '2.4.3 Focus Order',
    level: 'A',
    principle: 'Operable',
    title: 'Sequential Keyboard Navigation Order',
    whyManual: 'Focus order must preserve meaning and operability. Automation cannot judge whether tabbing between dynamic modals, dropdown menus, and tabs feels intuitive.',
    verificationSteps: [
      'Navigate using only Tab and Shift+Tab through the entire page from header to footer.',
      'Ensure focus moves logically and does not jump erratically across unrelated columns or hidden drawers.',
      'When opening dialog modals, verify focus is trapped within the dialog until dismissed.',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html',
  },
  {
    criterion: '2.4.4 Link Purpose (In Context)',
    level: 'A',
    principle: 'Operable',
    title: 'Clarity and context of link destinations',
    whyManual: 'An automated scanner can check if link text exists, but cannot evaluate if generic phrases like "Read More" or "Click Here" have unambiguous context in surrounding sentences.',
    verificationSteps: [
      'Extract a list of all link texts on the page.',
      'Verify that links provide specific destination keywords or use aria-label (e.g. "Read more about our 2026 ESG Report").',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html',
  },
  {
    criterion: '2.4.5 Multiple Ways',
    level: 'AA',
    principle: 'Operable',
    title: 'Two or more ways to locate web pages within a set',
    whyManual: 'Scanners analyze individual pages, but determining if the site provides multiple discovery mechanisms (e.g. navigation menu, site search, sitemap, related links) requires site-wide architectural evaluation.',
    verificationSteps: [
      'Verify the website contains at least two of: Global Navigation Menu, Search Bar, XML/HTML Sitemap, Table of Contents.',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/multiple-ways.html',
  },
  {
    criterion: '3.3.3 Error Suggestion',
    level: 'AA',
    principle: 'Understandable',
    title: 'Appropriateness and accuracy of error correction guidance',
    whyManual: 'Automated tools can detect that error text is rendered, but cannot determine whether the advice actually helps the user correct an invalid entry.',
    verificationSteps: [
      'Submit invalid form fields with intentionally malformed email, date, and telephone formats.',
      'Verify the resulting error messages provide actionable guidance (e.g. "Please enter your date as YYYY-MM-DD").',
    ],
    affectedPagesCount: 1,
    w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html',
  },
];

/**
 * Returns manual review items relevant to the requested WCAG level.
 */
export function getManualReviewChecklist(level: WCAGLevel = 'AA', totalPages = 1): ManualReviewItem[] {
  const filtered = WCAG_MANUAL_REVIEW_CATALOG.filter(item => {
    if (level === 'A') return item.level === 'A';
    if (level === 'AA') return item.level === 'A' || item.level === 'AA';
    return true; // AAA includes all
  });

  return filtered.map(item => ({
    ...item,
    affectedPagesCount: totalPages,
  }));
}
