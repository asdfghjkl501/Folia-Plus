import React, { useSyncExternalStore, type RefObject } from 'react';
import { RotateCw } from 'lucide-react';
import './wallOrientation.css';

type Direction = 'portrait' | 'landscape';
const deviceDirection = (): Direction => window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';

// Both pages can coexist during handoff. The last departing wall releases the frame.
const listeners = new Set<() => void>();
let choice: Direction | null = null;
const getDirection = () => choice ?? deviceDirection();

function updateFrame() {
    const html = document.documentElement;
    const direction = getDirection();
    html.dataset.wallDirection = direction;
    if (direction === deviceDirection()) delete html.dataset.wallTurn;
    else html.dataset.wallTurn = direction;
    listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
    listeners.add(notify);
    if (listeners.size === 1) {
        window.addEventListener('resize', updateFrame);
        updateFrame();
    }
    return () => {
        listeners.delete(notify);
        if (listeners.size) return;
        window.removeEventListener('resize', updateFrame);
        choice = null;
        delete document.documentElement.dataset.wallTurn;
        delete document.documentElement.dataset.wallDirection;
    };
}

export function useWallDirection() {
    return useSyncExternalStore(subscribe, getDirection);
}

// The phone frame may be embedded, with no access to system orientation locking.
export function WallOrientation({ viewport }: { viewport?: RefObject<HTMLDivElement | null> }) {
    const direction = useWallDirection();
    const label = direction === 'portrait' ? '切换横屏' : '切换竖屏';

    function turn() {
        const next = direction === 'portrait' ? 'landscape' : 'portrait';
        const rail = viewport?.current;
        if (!rail) {
            choice = next;
            updateFrame();
            return;
        }
        const middle = rail.scrollTop + rail.clientHeight / 2;
        const candidates = rail.querySelectorAll<HTMLElement>('.bravais-seam-track, [data-song-id]');
        const top = (node: HTMLElement) => {
            let y = 0;
            for (let el: HTMLElement | null = node; el && el !== rail; el = el.offsetParent as HTMLElement | null) {
                y += el.offsetTop;
            }
            return y;
        };
        const coversMiddle = (node: HTMLElement) => {
            const y = top(node);
            return middle >= y - 2 && middle <= y + node.offsetHeight + 2;
        };
        const feature = rail.querySelector<HTMLElement>('.song-feature');
        const anchor = feature && coversMiddle(feature) ? feature : Array.from(candidates).find(coversMiddle);
        const centered = anchor?.classList.contains('song-feature')
            && top(anchor) >= rail.scrollTop - 1
            && top(anchor) + anchor.offsetHeight <= rail.scrollTop + rail.clientHeight + 1;
        const fraction = !anchor || centered ? 0.5 : (middle - top(anchor)) / Math.max(1, anchor.offsetHeight);
        choice = next;
        updateFrame();
        if (!anchor) return;
        // Allow the seam and poster ResizeObservers to settle first.
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (!rail.isConnected) return;
            // A neighbor can move between the side columns and the regular grid.
            const target = rail.contains(anchor) ? anchor : Array.from(rail.querySelectorAll<HTMLElement>('[data-song-id]'))
                .find(item => item.dataset.songId === anchor.dataset.songId);
            if (target) rail.scrollTop = top(target) + fraction * target.offsetHeight - rail.clientHeight / 2;
        }));
    }

    return <button type="button" className="wall-orientation" aria-label={label} title={label}
        onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); turn(); }}>
        <RotateCw aria-hidden size={21} strokeWidth={1.8} />
    </button>;
}
