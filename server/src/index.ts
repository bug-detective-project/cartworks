import { createApp } from './app.ts';
import { port } from './config.ts';

createApp().listen(port, '0.0.0.0', () => {
  console.log(`CartWorks API on http://localhost:${port}`);
});
