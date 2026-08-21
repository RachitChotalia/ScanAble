import { AIRemediation, IssueImpact, WCAGLevel } from '@/types/audit';

export interface RemediationInput {
  url: string;
  pageUrl: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WCAGLevel;
  impact: IssueImpact;
  description: string;
  html?: string;
  target?: string;
  failureSummary?: string;
}

/**
 * Intelligent rule-specific fallback generator when offline.
 */
function generateContextualFallback(input: RemediationInput): AIRemediation {
  const { ruleId, wcagCriterion, target = 'element', html = '<div></div>', failureSummary = '' } = input;

  if (ruleId === 'image-alt' || ruleId.includes('image')) {
    const srcMatch = html.match(/src=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1] : 'image.jpg';
    return {
      explanation: 'The <img> tag is missing an alt attribute. Screen readers cannot describe the image to visually impaired users without an accessible alternative.',
      whyItMatters: 'Users with screen readers hear file names or blank pauses instead of descriptive content, rendering informative images completely inaccessible.',
      recommendedFix: 'Add a descriptive alt attribute describing the image purpose, or alt="" if the image is purely decorative.',
      correctedCode: `<!-- Informative image fix -->\n<img src="${src}" alt="Descriptive text explaining image purpose">\n\n<!-- Purely decorative image fix -->\n<img src="${src}" alt="" role="presentation">`,
      verificationSteps: [
        'Inspect the <img> element in browser DevTools.',
        'Verify that alt is present and accurately describes the image.',
        'If decorative, verify alt="" is empty so screen readers skip it.',
      ],
    };
  }

  if (ruleId === 'color-contrast') {
    return {
      explanation: 'The contrast ratio between the text foreground color and the element background color is lower than the WCAG AA requirement of 4.5:1 for normal text (or 3:1 for large text).',
      whyItMatters: 'Low-contrast text causes eye fatigue and makes content unreadable for users with low contrast sensitivity, cataract conditions, or when reading in direct sunlight.',
      recommendedFix: 'Darken the text color or lighten the background color until the contrast ratio reaches at least 4.5:1.',
      correctedCode: `/* In your CSS styles */\n${target} {\n  /* Old color with low contrast replaced with WCAG AA compliant tone */\n  color: #0F172A; /* Contrast ratio: 12.6:1 against #FFFFFF */\n  background-color: #FFFFFF;\n}`,
      verificationSteps: [
        'Open the Chrome DevTools Elements panel and click the color swatch.',
        'Check the built-in Contrast Ratio dropdown and verify it displays a green checkmark >= 4.5:1.',
      ],
    };
  }

  if (ruleId === 'link-name' || ruleId === 'button-name') {
    const isLink = ruleId === 'link-name';
    const tag = isLink ? 'a' : 'button';
    return {
      explanation: `The <${tag}> element does not contain discernible text, aria-label, or title. Assistive software cannot announce what this ${isLink ? 'link navigates to' : 'button triggers'}.`,
      whyItMatters: `Screen reader and voice control users cannot identify or click unlabelled ${tag}s, causing total functional blockers.`,
      recommendedFix: `Include visible text inside the <${tag}> or provide an aria-label attribute.`,
      correctedCode: isLink
        ? `<!-- Accessible link with aria-label or visible text -->\n<a href="/dashboard" aria-label="Go to User Dashboard">\n  <svg aria-hidden="true" class="icon">...</svg>\n  <span class="sr-only">Dashboard</span>\n</a>`
        : `<!-- Accessible button with aria-label -->\n<button type="button" aria-label="Close modal window">\n  <svg aria-hidden="true">...</svg>\n</button>`,
      verificationSteps: [
        'Hover or focus on the component using Chrome Accessibility tree inspector.',
        'Confirm the computed Accessible Name is announced and non-empty.',
      ],
    };
  }

  if (ruleId === 'label' || ruleId.includes('label')) {
    return {
      explanation: 'The form input field has no corresponding <label> element, aria-label, or aria-labelledby association.',
      whyItMatters: 'When blind users tab into this form field, screen readers announce "edit text" without explaining what data is requested.',
      recommendedFix: 'Explicitly associate a <label> with the input using the "for" attribute matching the input "id".',
      correctedCode: `<div class="form-group">\n  <label for="user-input-field">Full Name</label>\n  <input type="text" id="user-input-field" name="fullName" required>\n</div>`,
      verificationSteps: [
        'Click on the text label and verify browser focus shifts automatically into the input field.',
        'Verify in DevTools that the Accessible Name matches the label text.',
      ],
    };
  }

  return {
    explanation: `Violation detected for ${wcagCriterion}: ${failureSummary || input.description}.`,
    whyItMatters: 'Non-conformance with this criterion impairs navigation and comprehension for assistive technology users.',
    recommendedFix: `Review element "${target}" and update its semantic HTML structure and ARIA attributes according to WCAG 2.2 guidelines.`,
    correctedCode: `<!-- Accessible replacement for ${target} -->\n<div role="region" aria-label="Section Description">\n  ${html}\n</div>`,
    verificationSteps: [
      'Inspect the element in DevTools Accessibility tree.',
      'Test interaction using keyboard only (Tab, Enter, Space, Escape).',
      'Verify that accessibility audits pass without warnings.',
    ],
  };
}

/**
 * Generates AI-assisted plain-English explanations and corrected code using Groq / Grok / OpenAI.
 */
export async function generateAIRemediation(input: RemediationInput): Promise<AIRemediation> {
  const apiKey = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || (apiKey?.startsWith('gsk_') ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1');
  const model = process.env.AI_MODEL || (apiKey?.startsWith('gsk_') ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini');

  if (!apiKey) {
    return generateContextualFallback(input);
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert WCAG 2.2 accessibility engineer. Output only valid JSON with keys: explanation, whyItMatters, recommendedFix, correctedCode, verificationSteps (array of strings). Do not include markdown ticks around JSON.',
          },
          {
            role: 'user',
            content: `Analyze this WCAG 2.2 violation and provide actionable remediation:\nRule ID: ${input.ruleId}\nCriterion: ${input.wcagCriterion}\nLevel: ${input.wcagLevel}\nDescription: ${input.description}\nSelector: ${input.target}\nHTML Snippet: ${input.html}\nFailure Summary: ${input.failureSummary}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 700,
        response_format: { type: 'json_object' },
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const rawContent = data.choices?.[0]?.message?.content?.trim();
      if (rawContent) {
        const parsed = JSON.parse(rawContent.replace(/^```json\s*/i, '').replace(/```$/i, ''));
        return {
          explanation: parsed.explanation || input.description,
          whyItMatters: parsed.whyItMatters || 'Essential for WCAG compliance and assistive technology usability.',
          recommendedFix: parsed.recommendedFix || 'Apply recommended HTML/ARIA fix.',
          correctedCode: parsed.correctedCode || input.html || '',
          verificationSteps: Array.isArray(parsed.verificationSteps) ? parsed.verificationSteps : ['Verify in DevTools Accessibility tree.'],
        };
      }
    }
  } catch (err) {
    console.warn('[AI Remediation] LLM call failed or timed out, using fallback engine:', err);
  }

  return generateContextualFallback(input);
}
