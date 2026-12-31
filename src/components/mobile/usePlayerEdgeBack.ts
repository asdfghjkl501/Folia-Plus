import { useEffect, useRef } from 'react';

// Use the same navigation path as the player's back button, even in a rotated frame.
export function usePlayerEdgeBack(onBack?: () => void) {
    const callback = useRef(onBack);
    callback.current = onBack;
    const enabled = Boolean(onBack);
    useEffect(() => {
        if (!enabled) return;
        let start: { x: number; y: number; sign: number; turn?: string } | null = null;
        const point = (touch: Touch, turn?: string) => {
            if (turn === 'landscape') return [touch.clientY, innerWidth - touch.clientX, innerHeight];
            if (turn === 'portrait') return [innerHeight - touch.clientY, touch.clientX, innerHeight];
            return [touch.clientX, touch.clientY, innerWidth];
        };
        const cancel = () => { start = null; };
        const begin = (e: TouchEvent) => {
            cancel();
            if (!document.documentElement.dataset.phonePlayer || e.touches.length !== 1 || !(e.target instanceof Element)) return;
            if (e.target.closest('button,input,a,textarea,[role="slider"],[role="dialog"],.compact-capsule,.st-window,[data-testid="lyric-style-popover"]')) return;
            const turn = document.documentElement.dataset.wallTurn;
            const [x, y, w] = point(e.touches[0], turn);
            if (x <= 24 || x >= w - 24) start = { x, y, sign: x <= 24 ? 1 : -1, turn };
        };
        const move = (e: TouchEvent) => {
            if (!start || e.touches.length !== 1 || start.turn !== document.documentElement.dataset.wallTurn) return cancel();
            const [x, y] = point(e.touches[0], start.turn);
            const dx = (x - start.x) * start.sign;
            const dy = Math.abs(y - start.y);
            if (dx < -8 || (dy > 12 && dy > dx)) return cancel();
            if (dx > 8 && e.cancelable) e.preventDefault();
        };
        const end = (e: TouchEvent) => {
            const from = start;
            cancel();
            if (!from || e.touches.length || from.turn !== document.documentElement.dataset.wallTurn) return;
            const [x, y] = point(e.changedTouches[0], from.turn);
            const dx = (x - from.x) * from.sign;
            if (dx < 60 || dx < Math.abs(y - from.y) * 1.6) return;
            if (e.cancelable) e.preventDefault();
            callback.current?.();
        };
        window.addEventListener('touchstart', begin, { capture: true, passive: true });
        window.addEventListener('touchmove', move, { capture: true, passive: false });
        window.addEventListener('touchend', end, { capture: true, passive: false });
        window.addEventListener('touchcancel', cancel, true);
        return () => {
            window.removeEventListener('touchstart', begin, true);
            window.removeEventListener('touchmove', move, true);
            window.removeEventListener('touchend', end, true);
            window.removeEventListener('touchcancel', cancel, true);
        };
    }, [enabled]);
}
