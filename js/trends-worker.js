// Runs the deeper trends in the background, so the page does not freeze. Started by trends-page.js.
import { findTrends } from './trends.js';

self.addEventListener('message', async ({ data }) => {
  try {
    self.postMessage({ result: await findTrends(data, progress => self.postMessage({ progress })) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
});
