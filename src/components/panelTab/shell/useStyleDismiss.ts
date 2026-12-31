import { useCallback, useEffect, useRef } from 'react';

// Allow the pointer to cross the gap between the player handle and its lyric choices.
export function useStyleDismiss(open: boolean, close: () => void) {
    const timer = useRef<number | null>(null);
    const cancel = useCallback(() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
    }, []);
    const leave = () => {
        if (!open || timer.current !== null) return;
        timer.current = window.setTimeout(() => {
            timer.current = null;
            close();
        }, 260);
    };

    useEffect(() => {
        if (!open) return;
        window.addEventListener('blur', close);
        return () => {
            cancel();
            window.removeEventListener('blur', close);
        };
    }, [open, close, cancel]);

    return { cancel, leave };
}
