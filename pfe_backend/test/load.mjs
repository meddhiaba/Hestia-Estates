import fs from 'fs';

let autocannon;
try {
  // Use dynamic import or require. If it fails, we catch it.
  const m = await import('autocannon');
  autocannon = m.default || m;
} catch (e) {
  console.log('autocannon not installed. Skipping load test.');
  process.exit(0);
}

const url = 'http://localhost:5000/api/v1/properties'; // example endpoint

console.log('Running load test on', url);

const instance = autocannon({
  url: url,
  connections: 10,
  pipelining: 1,
  duration: 10
}, (err, result) => {
  if (err) {
    console.error('Load test failed:', err);
    process.exit(1);
  }
  
  console.log('Load test completed.');
  const report = `
## Backend Load Test Report
- **URL**: ${url}
- **Requests/sec**: ${result.requests.average}
- **Latency (ms)**: ${result.latency.average} (avg), ${result.latency.p99} (p99)
- **Errors**: ${result.errors}
- **Timeouts**: ${result.timeouts}
  `;
  console.log(report);
  
  // optionally write to file if needed, but the orchestrator will capture stdout
});
