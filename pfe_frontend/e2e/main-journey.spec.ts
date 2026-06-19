import { test, expect } from '@playwright/test';

test.describe('Main User Journey', () => {
  test('has title and can navigate', async ({ page }) => {
    await page.goto('/');
    // Check if there is some title or recognizable element
    // Assuming a standard Next.js app or specific title, we will just ensure it loads
    const title = await page.title();
    expect(title).not.toBe('');
    
    // Check if the page is not an error page (basic sanity check)
    const content = await page.textContent('body');
    expect(content).not.toContain('Application Error');
  });

  test('can check dashboard or protected route redirects', async ({ page }) => {
    // Navigating to a protected route without auth should redirect
    const response = await page.goto('/dashboard');
    // It might redirect to login or show an unauthorized message
    // We will just verify it doesn't crash 500
    expect(response?.status()).not.toBe(500);
  });
});
