import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useBottomDockStore } from '../../../stores/useBottomDockStore';
import { isFoliaMobileSurface } from '../../../utils/appSurface';

const landscape = () => {
    const direction = document.documentElement.dataset.wallDirection;
    return direction ? direction === 'landscape' : window.innerWidth > window.innerHeight;
};
const control = 'button, input, a, [role="slider"], [data-folium-part="progress.track"]';

// A tap explicitly sets the compact player's state. Hover still works until
// the first tap, and a rotation preserves the state without a simulated hover.
export function usePhoneCapsuleResize(expanded: boolean) {
    const [manual, setManual] = useState<boolean | null>(null);
    const press = useRef<{ x: number; y: number; open: boolean } | null>(null);
    const visible = manual ?? expanded;

    useEffect(() => {
        if (!isFoliaMobileSurface) return;
        const { setPhoneResizeHold } = useBottomDockStore.getState();
        if (manual === true) setPhoneResizeHold(true);
        const release = () => setManual(null);
        const outside = (event: PointerEvent) => {
            if (!(event.target instanceof Element)) return;
            if (event.target.closest('.wall-orientation')) {
                setManual(visible);
                return;
            }
            if (!event.target.closest('.compact-capsule')) release();
        };
        const resize = () => {
            if (visible) setManual(true);
        };
        window.addEventListener('resize', resize);
        window.addEventListener('pointerdown', outside, true);
        window.addEventListener('blur', release);
        return () => {
            window.removeEventListener('resize', resize);
            window.removeEventListener('pointerdown', outside, true);
            window.removeEventListener('blur', release);
            if (manual === true) setPhoneResizeHold(false);
        };
    }, [manual, visible]);

    const onPointerDownCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
        press.current = null;
        if (event.button !== 0 || !(event.target instanceof Element) || event.target.closest(control)) return;
        if (!landscape() && manual === null) return;
        press.current = { x: event.clientX, y: event.clientY, open: visible };
    };
    // Handle taps here instead of letting the player page consume the next click.
    const onPointerUpCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (press.current && event.pointerType === 'touch') event.stopPropagation();
    };
    const onClick = (event: MouseEvent<HTMLDivElement>) => {
        const from = press.current;
        press.current = null;
        if (!from || !(event.target instanceof Element) || event.target.closest(control)) return;
        event.stopPropagation();
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 10) setManual(!from.open);
    };
    return {
        visible,
        events: { onPointerDownCapture, onPointerUpCapture, onClick, 'data-phone-open': manual === null ? undefined : String(manual) },
    };
}
