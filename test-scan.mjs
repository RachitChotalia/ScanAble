import puppeteer from 'puppeteer';
import axe from 'axe-core';

async function runTest() {
  console.log("Launching browser...");
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  const testUrl = 'https://example.com'; // Simple site for test
  console.log(`Navigating to ${testUrl}...`);
  await page.goto(testUrl, { waitUntil: 'networkidle2' });
  
  console.log("Injecting axe-core...");
  await page.evaluate(axe.source);
  
  console.log("Running accessibility audit...");
  const results = await page.evaluate(async () => {
    return await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] }
    });
  });
  
  console.log(`\n--- RESULTS FOR ${testUrl} ---`);
  console.log(`Violations Found: ${results.violations.length}`);
  console.log(`Passes: ${results.passes.length}`);
  console.log(`Incomplete: ${results.incomplete.length}`);
  
  if (results.violations.length > 0) {
    console.log("\nViolation Details:");
    results.violations.forEach((v, i) => {
      console.log(`${i+1}. Rule: ${v.id} - ${v.description}`);
      console.log(`   Impact: ${v.impact}`);
      console.log(`   Nodes Affected: ${v.nodes.length}`);
    });
  } else {
    console.log("\nNo WCAG 2.1 AA violations found! Let's test a known bad URL if needed.");
  }
  
  await browser.close();
}

runTest().catch(console.error);
