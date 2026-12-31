import React, { useLayoutEffect, useMemo, useRef } from 'react';
import type { Line, VisualizerMode } from '../../types';
import type { VisualizerSharedProps } from '../visualizer/definition';
import { resolveThemeFontStack, resolveThemeFontWeight } from '../../utils/fontStacks';
import './phoneLyrics.css';

type Props = { mode: VisualizerMode; player: VisualizerSharedProps };

// Preserve punctuation and spaces that aren't part of the timed tokens.
function tokens(line: Line) {
    const result: { text: string; start?: number; end?: number }[] = [];
    let cursor = 0;
    for (const word of line.words ?? []) {
        if (!word.text) continue;
        const pos = line.fullText.indexOf(word.text, cursor);
        if (pos < 0) continue;
        if (pos > cursor) result.push({ text: line.fullText.slice(cursor, pos) });
        result.push({ text: word.text, start: word.startTime, end: word.endTime });
        cursor = pos + word.text.length;
    }
    if (cursor < line.fullText.length) result.push({ text: line.fullText.slice(cursor) });
    return result;
}

function PhoneVerse({ mode, player, line }: Props & { line: Line }) {
    const frame = useRef<HTMLDivElement>(null);
    const verse = useRef<HTMLDivElement>(null);
    const translation = useRef<HTMLDivElement>(null);
    const parts = useMemo(() => tokens(line), [line]);
    const wideText = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(line.fullText);
    const { lines, currentLineIndex: index, currentTime, theme, lyricsFontScale = 1 } = player;
    const alternate = player.subtitleContentMode === 'romanization' ? line.romanization
        : player.subtitleContentMode === 'both' ? [line.romanization, line.translation].filter(Boolean).join(' · ') : line.translation;
    const sub = player.hideTranslationSubtitle || player.showSubtitleTranslation === false ? '' : alternate;
    useLayoutEffect(() => {
        const box = frame.current;
        const main = verse.current;
        if (!box || !main) return;
        const fit = () => {
            const w = box.clientWidth;
            const h = box.clientHeight;
            if (!w || !h) return;
            const wide = w > h;
            const maxWidth = Math.floor(Math.min(w * (wide ? .84 : .88), 1080));
            const maxHeight = Math.max(64, h - (wide ? 178 : Math.min(290, h * .48)));
            main.style.width = `${maxWidth}px`;
            const top = Math.round(Math.min(w * (wide ? .059 : .094), h * .13, 68) * lyricsFontScale);
            const comfortable = Math.max(1, Math.min(wide ? 2 : 3, Math.floor(maxHeight / (top * 1.32))));
            const length = Array.from(line.fullText).length;
            const target = wideText ? length : length * .54;
            const fitted = maxWidth * comfortable / Math.max(1, target);
            // Measure with the actual font and line breaking engine. Never exceed the
            // same safe area when the transport fades or the subtitle changes.
            let low = 8;
            let high = Math.max(16, Math.min(top, Math.max(Math.round(top * .70), Math.floor(fitted))));
            while (low < high) {
                const size = Math.ceil((low + high) / 2);
                main.style.fontSize = `${size}px`;
                if (main.scrollWidth <= maxWidth + 1 && main.offsetHeight <= maxHeight) low = size;
                else high = size - 1;
            }
            main.style.fontSize = `${low}px`;
            box.style.setProperty('--verse-half', `${main.offsetHeight / 2}px`);
            const spare = (h - main.offsetHeight) / 2;
            const nextSize = Math.min(23, Math.max(13, Math.round(low * .55)));
            box.style.setProperty('--verse-small', `${nextSize}px`);
            const gap = Math.max(8, Math.min(24, h * .024));
            box.style.setProperty('--verse-gap', `${gap}px`);
            const caption = translation.current;
            const room = spare - 84 - gap;
            if (caption) {
                caption.style.display = '';
                if (caption.offsetHeight > room) caption.style.display = 'none';
            }
            const captionHeight = caption?.offsetHeight ?? 0;
            box.style.setProperty('--verse-sub', captionHeight ? `${captionHeight + gap}px` : '0px');
            box.dataset.before = String(spare > 78 + gap + nextSize * 2.75);
            box.dataset.after = String(room - captionHeight > nextSize * 2.75 + gap);
        };
        const observer = new ResizeObserver(fit);
        observer.observe(box);
        document.fonts.addEventListener('loadingdone', fit);
        fit();
        return () => {
            observer.disconnect();
            document.fonts.removeEventListener('loadingdone', fit);
        };
    }, [line, mode, lyricsFontScale, theme, sub, wideText]);
    useLayoutEffect(() => {
        const target = verse.current;
        if (!target) return;
        const nodes = target.querySelectorAll('span');
        const sync = (time: number) => {
            parts.forEach(({ start, end }, i) => {
                if (start === undefined || end === undefined || end <= start) return;
                const phase = time < start ? 'next' : time >= end ? 'past' : 'active';
                if (nodes[i].dataset.phase !== phase) nodes[i].dataset.phase = phase;
                if (phase === 'active') nodes[i].style.setProperty('--sung', `${(100 * (time - start) / (end - start)).toFixed(1)}%`);
            });
        };
        sync(currentTime.get());
        return currentTime.on('change', sync);
    }, [currentTime, parts]);
    return <div className="phone-lyrics" ref={frame} data-mode={mode} style={{
        fontFamily: resolveThemeFontStack(theme), fontWeight: resolveThemeFontWeight(theme, 600),
        color: theme.primaryColor, '--verse-accent': theme.accentColor, '--verse-bg': theme.backgroundColor,
    } as React.CSSProperties}>
        <div className="verse-before" dir="auto">{lines[index - 1]?.fullText}</div>
        <div className="verse-current" key={`${line.startTime}${line.fullText}`} dir="auto" ref={verse}>
            {parts.map(({ text }, i) => <span key={i} style={{ animationDelay: `${Math.min(220, i * 24)}ms` }}>{text}</span>)}
        </div>
        {sub && <div className="verse-alt" dir="auto" ref={translation}>{sub}</div>}
        <div className="verse-after" dir="auto">{lines[index + 1]?.fullText}</div>
    </div>;
}

export function PhoneLyrics(props: Props) {
    const { lines, currentLineIndex } = props.player;
    const line = lines[currentLineIndex];
    return line?.fullText?.trim() ? <PhoneVerse {...props} line={line} /> : null;
}
