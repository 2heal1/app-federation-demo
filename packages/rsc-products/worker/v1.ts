import serviceProvider from '../dist-v1/worker/mf-service-provider.js';
import { createRscProductsWorker } from './shared';

export default createRscProductsWorker(serviceProvider, 'v1');
