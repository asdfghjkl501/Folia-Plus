import React from 'react';
import { createRoot } from 'react-dom/client';
import TouchLibrary from './TouchLibrary';

const container = document.createElement('div');
container.id='touch-root';
document.body.appendChild(container);
createRoot(container).render(<React.Suspense fallback={null}><TouchLibrary /></React.Suspense>);
