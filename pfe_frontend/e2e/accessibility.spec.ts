import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility Audits', () => {
  test('homepage should not have any automatically detectable accessibility issues', async ({ page }) => {
    await page.goto('/');
    
    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    
    // Check if there are violations, if there are, they will be reported
    // We use expect.soft to let the test continue and report all issues at the end
    expect.soft(accessibilityScanResults.violations).toEqual([]);
  });
});
