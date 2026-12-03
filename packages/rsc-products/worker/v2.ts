import serviceProvider from '../dist-v2/worker/mf-service-provider.js';
import { createRscProductsWorker } from './shared';

export default createRscProductsWorker(serviceProvider, 'v2');
