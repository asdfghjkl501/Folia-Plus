import { useLayoutEffect, useRef } from 'react';
import { isFoliaMobileSurface } from '../../utils/appSurface';

// Observe the active wall without extending the lifetime of its rotation override.
export function usePortraitPanel(open: boolean, close: () => void) {
    const onDismiss = useRef(close);
    useLayoutEffect(() => { onDismiss.current = close; }, [close]);
    useLayoutEffect(() => {
        if (!open || !isFoliaMobileSurface) return;
        const html = document.documentElement;
        const screen = window.matchMedia('(orientation: landscape)');
        const sync = () => {
            const direction = html.dataset.wallDirection;
            if (direction ? direction === 'landscape' : screen.matches) onDismiss.current();
        };
        const observer = new MutationObserver(sync);
        observer.observe(html, { attributes: true, attributeFilter: ['data-wall-direction'] });
        screen.addEventListener('change', sync);
        sync();
        return () => {
            observer.disconnect();
            screen.removeEventListener('change', sync);
        };
    }, [open]);
}
