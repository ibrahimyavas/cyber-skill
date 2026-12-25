import { createServer } from 'node:http';
import { app } from './src/app.js';
import { attachSocket } from './src/live.js';
import { PORT } from './src/config.js';

const server = createServer(app);
attachSocket(server);
server.listen(PORT, () => console.log(`Pano ${PORT} portunda`));
