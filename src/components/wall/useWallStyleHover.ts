import { useCallback, useEffect, useRef, useState } from 'react';
import { WALL_STYLE_REQUEST } from './wallStyleRequest';

// Allow time to cross the gap above the handle without blocking the locate button in between.
const CROSSING_MS = 350;

export function useWallStyleHover(enabled: boolean) {
    const [open, setOpen] = useState(false);
    const timer = useRef<number | null>(null);
    const cancel = useCallback(() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
    }, []);
    const close = useCallback(() => {
        cancel();
        setOpen(false);
    }, [cancel]);
    const show = useCallback(() => {
        cancel();
        if (enabled) setOpen(true);
    }, [cancel, enabled]);
    const dismissAfter = (delay: number) => {
        cancel();
        timer.current = window.setTimeout(close, delay);
    };

    useEffect(() => {
        if (!enabled) {
            close();
            return;
        }
        const handleShortcut = (event: Event) => {
            event.preventDefault();
            show();
        };
        window.addEventListener(WALL_STYLE_REQUEST, handleShortcut);
        window.addEventListener('blur', close);
        return () => {
            cancel();
            window.removeEventListener(WALL_STYLE_REQUEST, handleShortcut);
            window.removeEventListener('blur', close);
        };
    }, [enabled, cancel, close, show]);

    return {
        open: enabled && open, close, show, cancel,
        leave: () => dismissAfter(CROSSING_MS),
        leaveTrack: () => dismissAfter(750),
    };
}
