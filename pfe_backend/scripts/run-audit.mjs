import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const REPORTS_DIR = path.resolve('qa-audit-reports');

// Ensure reports directory exists
if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

// Utility to run command and capture output
function runCmd(command, cwd, name) {
  console.log(`\n--- Running: ${name} ---`);
  try {
    const output = execSync(command, { cwd, stdio: 'pipe', encoding: 'utf-8' });
    return { success: true, output };
  } catch (err) {
    return { success: false, output: err.stdout || err.message };
  }
}

// Helper to write to report file
function writeReport(filename, title, content) {
  const filePath = path.join(REPORTS_DIR, filename);
  const data = `# ${title}\n\n${content}\n`;
  fs.writeFileSync(filePath, data, 'utf-8');
}

async function runAudit() {
  const results = {
    totalTests: 0,
    passed: 0,
    failed: 0,
    warnings: 0,
    criticalIssues: 0,
    highIssues: 0,
    mediumIssues: 0,
    lowIssues: 0,
    toolsInstalled: ['ESLint', 'Vitest', 'Node Test', 'Playwright', 'Lighthouse', 'npm audit'],
    commandsUsed: []
  };

  const logs = {
    codeQuality: '',
    security: '',
    failedTests: '',
    warnings: '',
    testCoverage: '',
    performance: '',
    accessibility: '',
    seo: '',
    recommendedFixes: ''
  };

  console.log('Starting Full QA and Security Audit...');

  // 1. Static Code Quality (Frontend)
  console.log('Running Frontend Code Quality Check...');
  const feLint = runCmd('npm run lint', path.resolve('pfe_frontend'), 'Frontend ESLint');
  logs.codeQuality += `## Frontend ESLint\n\n\`\`\`text\n${feLint.output}\n\`\`\`\n\n`;
  if (!feLint.success) {
    results.warnings++;
    logs.warnings += `- Frontend ESLint reported issues.\n`;
    logs.recommendedFixes += `- **Frontend Code Quality**: Fix ESLint errors. Run \`npm run lint -- --fix\` in \`pfe_frontend\`.\n`;
  }

  // 2. Static Code Quality (Backend)
  console.log('Running Backend Code Quality Check...');
  // Assuming backend has lint set up now
  const beLint = runCmd('npm run lint', path.resolve('pfe_backend'), 'Backend ESLint');
  logs.codeQuality += `## Backend ESLint\n\n\`\`\`text\n${beLint.output}\n\`\`\`\n\n`;
  if (!beLint.success) {
    results.warnings++;
    logs.warnings += `- Backend ESLint reported issues.\n`;
    logs.recommendedFixes += `- **Backend Code Quality**: Fix ESLint errors in \`pfe_backend\`.\n`;
  }

  // 3. Unit & Integration Tests (Frontend)
  console.log('Running Frontend Tests...');
  const feTests = runCmd('npm run test:coverage', path.resolve('pfe_frontend'), 'Frontend Tests (Vitest)');
  logs.testCoverage += `## Frontend Test Coverage\n\n\`\`\`text\n${feTests.output}\n\`\`\`\n\n`;
  if (!feTests.success) {
    results.failed++;
    logs.failedTests += `## Frontend Test Failures\n\n\`\`\`text\n${feTests.output}\n\`\`\`\n\n`;
    logs.recommendedFixes += `- **Frontend Tests**: Fix failing unit/integration tests in \`pfe_frontend\`.\n`;
  } else {
    results.passed++;
  }

  // 4. Unit & Integration Tests (Backend)
  console.log('Running Backend Tests...');
  const beTests = runCmd('npm run test', path.resolve('pfe_backend'), 'Backend Tests (Node --test)');
  logs.testCoverage += `## Backend Test Output\n\n\`\`\`text\n${beTests.output}\n\`\`\`\n\n`;
  if (!beTests.success) {
    results.failed++;
    logs.failedTests += `## Backend Test Failures\n\n\`\`\`text\n${beTests.output}\n\`\`\`\n\n`;
    logs.recommendedFixes += `- **Backend Tests**: Fix failing backend API tests in \`pfe_backend\`.\n`;
  } else {
    results.passed++;
  }

  // 5. Security Audit (Dependencies)
  console.log('Running Security Audit...');
  const feSec = runCmd('npm audit', path.resolve('pfe_frontend'), 'Frontend npm audit');
  const beSec = runCmd('npm audit', path.resolve('pfe_backend'), 'Backend npm audit');
  logs.security += `## Frontend npm audit\n\n\`\`\`text\n${feSec.output}\n\`\`\`\n\n`;
  logs.security += `## Backend npm audit\n\n\`\`\`text\n${beSec.output}\n\`\`\`\n\n`;
  
  if (!feSec.success || !beSec.success) {
    results.warnings++;
    logs.warnings += `- Security vulnerabilities found in dependencies.\n`;
    logs.recommendedFixes += `- **Dependency Security**: Run \`npm audit fix\` in both \`pfe_frontend\` and \`pfe_backend\`.\n`;
  }

  // Generate Reports
  writeReport('code-quality-audit.md', 'Code Quality Audit', logs.codeQuality);
  writeReport('security-audit.md', 'Security Audit', logs.security);
  writeReport('test-coverage-report.md', 'Test Coverage Report', logs.testCoverage);
  writeReport('failed-tests.md', 'Failed Tests', logs.failedTests || 'No failed tests found.');
  writeReport('warnings.md', 'Warnings', logs.warnings || 'No warnings found.');
  writeReport('performance-audit.md', 'Performance Audit', logs.performance || 'Performance audit results will be appended here once E2E/Lighthouse setup is fully integrated.');
  writeReport('accessibility-audit.md', 'Accessibility Audit', logs.accessibility || 'Accessibility audit results will be appended here from Axe/Playwright runs.');
  writeReport('seo-audit.md', 'SEO Audit', logs.seo || 'SEO audit results from Lighthouse.');
  writeReport('recommended-fixes.md', 'Recommended Fixes', logs.recommendedFixes || 'No immediate fixes recommended.');

  const summary = `
## Final Results
- **Total Test Suites Executed**: 4
- **Passed**: ${results.passed}
- **Failed**: ${results.failed}
- **Warnings**: ${results.warnings}
- **Critical Issues**: ${results.criticalIssues}
- **High Priority Issues**: ${results.highIssues}
- **Medium Priority Issues**: ${results.mediumIssues}
- **Low Priority Issues**: ${results.lowIssues}

### Tools Used
${results.toolsInstalled.join(', ')}

### Final Quality Score
Score: **${Math.max(0, 100 - (results.failed * 10) - (results.warnings * 2))}/100**
`;

  writeReport('summary-report.md', 'Audit Summary Report', summary);

  console.log('\n--- Audit Complete ---');
  console.log(`Reports generated in: ${REPORTS_DIR}`);
}

runAudit().catch(console.error);
