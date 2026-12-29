import { versionInfo } from '../version.js';
import { parentPort, workerData } from 'node:worker_threads';
import { synthesizeWav, SynthesisError } from '../synthesis.js';

const controller = new AbortController();
parentPort.once('message', () => controller.abort());
try {
  if (workerData.fingerprint !== versionInfo.fingerprint) {
    throw new Error('Synthesis resources changed. Restart the service.');
  }
  const wav = await synthesizeWav(workerData.request, { signal: controller.signal });
  parentPort.postMessage({ wav }, [wav]);
} catch (error) {
  const code = error instanceof SynthesisError ? error.code : 'ENGINE_FAILURE';
  parentPort.postMessage({ code });
} finally {
  parentPort.close();
}
