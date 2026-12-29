import { createService } from '../service/http.js';

const port = process.env.VOXMACHINA_SERVICE_PORT ?? '4174';
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
  console.error('VOXMACHINA_SERVICE_PORT must be an integer from 1 to 65535.');
  process.exitCode = 1;
} else {
  const service = createService();
  try {
    await service.listen(Number(port));
    console.log('VoxMachina http://127.0.0.1:' + port + '/api/v1');
    const stop = async () => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      await service.close();
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  } catch (error) {
    console.error('Cannot start local synthesis service:', error.code);
    process.exitCode = 1;
  }
}
