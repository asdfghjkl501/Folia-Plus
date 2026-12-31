import { pigment } from './inkPigment';

// Transfer a single rendered sheet without reading pixels on the playback thread.
const image = pigment()?.transferToImageBitmap();
if (image) globalThis.postMessage(image, { transfer: [image] });
else globalThis.postMessage(null);
