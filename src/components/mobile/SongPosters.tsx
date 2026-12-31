import React, { useRef, type ReactNode } from 'react';
import { Music2 } from 'lucide-react';
import { WallOrientation } from './WallOrientation';
import './songPosters.css';

export function uniqueSongs<T>(items: readonly T[], identity: (item: T) => string) {
    const seen = new Set<string>();
    return items.filter(item => {
        const key = identity(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

type RailProps = {
    viewport: React.RefObject<HTMLDivElement | null>;
    kind: 'chart' | 'queue';
    children: ReactNode;
};

// Touch and wheel scrolling are native. Mouse dragging also works in the phone preview.
export function PosterRail({ viewport, kind, children }: RailProps) {
    const start = useRef<{ x: number; y: number; top: number } | null>(null);
    const dragged = useRef(false);
    return <>
        <WallOrientation viewport={viewport} />
        <div className="song-rail" data-song-wall={kind} ref={viewport} tabIndex={0}
            onPointerDown={event => {
                dragged.current = false;
                start.current = event.pointerType === 'mouse' && event.button === 0
                    && !(event.target as Element).closest('input')
                    ? { x: event.clientX, y: event.clientY, top: event.currentTarget.scrollTop } : null;
            }}
            onPointerMove={event => {
                const from = start.current;
                if (!from || !event.buttons) return;
                const turn = document.documentElement.dataset.wallTurn;
                const dy = turn ? (event.clientX - from.x) * (turn === 'landscape' ? -1 : 1) : event.clientY - from.y;
                if (!dragged.current && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 6) return;
                if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
                dragged.current = true;
                event.currentTarget.scrollTop = from.top - dy;
            }}
            onPointerUp={() => { start.current = null; }}
            onPointerCancel={() => { start.current = null; }}
            onClickCapture={event => {
                if (event.detail && dragged.current) {
                    event.stopPropagation();
                    event.preventDefault();
                }
            }}>
            {children}
        </div>
    </>;
}

type FaceProps = {
    title: string; artist: string; cover?: string; rank: number; current: boolean;
    disabled?: boolean; activate: () => void; children?: ReactNode;
};

export function SongFace({ title, artist, cover, rank, current, disabled, activate, children }: FaceProps) {
    return <>
        <button className="song-face" type="button" onClick={activate} disabled={disabled}
            style={cover ? { '--poster-art': 'url(' + JSON.stringify(cover) + ')' } as React.CSSProperties : undefined}
            aria-label={title + ' · ' + artist} aria-current={current || undefined}>
            <Music2 size={24} aria-hidden />
            {cover && <img key={cover} src={cover} loading="lazy" referrerPolicy="no-referrer"
                alt="" draggable={false} onError={e => { e.currentTarget.hidden = true; }} />}
            <span className="song-rank">{String(rank).padStart(2, '0')}</span>
            <span className="song-caption"><strong>{title}</strong><small>{artist}</small></span>
        </button>
        {children}
    </>;
}
