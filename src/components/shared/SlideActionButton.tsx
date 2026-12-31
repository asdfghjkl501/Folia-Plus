import { panelSlideIntent, PANEL_SLIDE_TRIGGER_PX as TRIGGER_DISTANCE, PANEL_SLIDE_CLAMP_PX as MAX_DRAG } from '../../utils/panelSlideGesture';
import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

// src/components/shared/SlideActionButton.tsx
// The player-style round action button with a second action on a leftward slide: tap the button for
// the primary action, or drag it along its track to reach the one waiting at the far end.
//
// Lifted out of GridListSearchButton so the poster wall could carry the same control. Only the
// mechanics live here — the gesture, the track and the drag feedback. Where the button sits, what
// its two ends do and how the destination is chosen stay with each caller, because those are the
// parts that genuinely differ between a grid and the wall.

export interface SlideActionButtonProps {
    icon: LucideIcon;
    /** Tooltip for the button itself, naming what a tap does. */
    title: string;
    onActivate: () => void;
    slideIcon: LucideIcon;
    /** Tooltip at the far end of the track, naming where the slide goes. */
    slideTitle: string;
    onSlide?: () => void;
    /** The open panel holds the thumb at the left end independently of pointer capture. */
    slidePanel?: { open: boolean; cancel: () => void; leaveTrack: () => void; close: () => void };
    isDaylight: boolean;
    accentColor: string;
    /** 拖满时按钮变成强调色底，上面图标的颜色（缺省白色；强调色可能本身就很浅，例如墙面工具按钮读 --text-on-accent）。 */
    accentForeground?: string;
    disabled?: boolean;
    /**
     * 挂在紧凑档进度条胶囊的右端（progress-bar v3）：缩成 40、不再半藏在窗口边上、去掉自己的底色
     * （胶囊的玻璃就是它的底），仅歌词样式保留左滑。位置由调用方平移。
     */
    docked?: boolean;
}

export const SlideActionButton: React.FC<SlideActionButtonProps> = ({
    icon: Icon,
    title,
    onActivate,
    slideIcon: SlideIcon,
    slideTitle,
    onSlide,
    slidePanel,
    isDaylight,
    accentColor,
    accentForeground = '#ffffff',
    disabled = false,
    docked = false,
}) => {
    const [showGuideLine, setShowGuideLine] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const gestureRef = useRef<{ pointerId: number; startX: number; startY: number; triggered: boolean } | null>(null);
    const suppressClickRef = useRef(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const trackEndIconRef = useRef<HTMLDivElement>(null);
    const trackFillRef = useRef<HTMLDivElement>(null);
    const supportsHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const guideVisible = Boolean(onSlide && !slidePanel && showGuideLine);
    const motionClass = docked
        ? 'translate-x-0 opacity-100 scale-[0.8333] origin-right'
        : slidePanel?.open || guideVisible || isDragging
            ? 'translate-x-0 opacity-100'
            : supportsHover
                ? 'translate-x-1/2 opacity-60 group-hover:translate-x-0 group-hover:opacity-100 md:translate-x-0 md:opacity-100 md:hover:scale-105'
                : 'translate-x-1/2 opacity-60';

    const setDestinationFeedback = (progress: number) => {
        const icon = trackEndIconRef.current;
        if (!icon) return;
        icon.style.opacity = String(0.35 + progress * 0.65);
        icon.style.transform = `scale(${1 + progress * 0.15}) rotate(${progress * 45}deg)`;
        icon.style.color = progress >= 1 ? accentColor : '';
    };

    const resetDestinationFeedback = () => {
        const icon = trackEndIconRef.current;
        if (!icon) return;
        icon.style.transition = 'opacity 150ms ease-out, transform 150ms ease-out, color 150ms ease-out';
        icon.style.opacity = '0.35';
        icon.style.transform = 'scale(1) rotate(0deg)';
        icon.style.color = '';
    };

    const setDragFeedback = (deltaX: number) => {
        const button = buttonRef.current;
        if (!button) return;
        const dragX = Math.max(-MAX_DRAG, Math.min(0, deltaX));
        const progress = Math.min(1, Math.abs(dragX) / TRIGGER_DISTANCE);
        button.style.transition = 'none';
        button.style.setProperty('--slide-x', `${dragX}px`);
        button.style.filter = `brightness(${1 + progress * 0.18})`;
        const primaryIcon = button.querySelector('svg');
        if (primaryIcon) {
            primaryIcon.style.transform = `rotate(${progress * -180}deg)`;
            primaryIcon.style.scale = String(1 - progress * 0.1);
        }
        if (progress >= 1) {
            button.style.backgroundColor = accentColor;
            button.style.color = accentForeground;
            button.style.boxShadow = `0 0 16px ${accentColor}66, 0 18px 42px rgba(0, 0, 0, ${0.24 + progress * 0.16})`;
        } else {
            button.style.backgroundColor = '';
            button.style.color = '';
            button.style.boxShadow = `0 18px 42px rgba(0, 0, 0, ${0.24 + progress * 0.16})`;
        }
        const fill = trackFillRef.current;
        if (fill) {
            fill.style.transition = 'none';
            fill.style.width = `${48 + Math.abs(dragX)}px`;
            fill.style.backgroundColor = progress >= 1 ? accentColor : '';
            fill.style.opacity = progress >= 1 ? '0.35' : '';
        }
        if (trackEndIconRef.current) trackEndIconRef.current.style.transition = 'none';
        setDestinationFeedback(progress);
    };

    const resetDragFeedback = (mode: 'release' | 'trigger' = 'release', deltaX = 0) => {
        setIsDragging(false);
        const button = buttonRef.current;
        if (!button) return;
        const dragX = Math.max(-MAX_DRAG, Math.min(0, deltaX));
        const fill = trackFillRef.current;
        const destination = trackEndIconRef.current;
        if (mode === 'trigger') {
            button.animate([
                { transform: `translateX(${dragX}px) scale(1)`, opacity: '1', filter: 'brightness(1.18)' },
                { transform: 'translateX(-80px) scale(0.8)', opacity: '0' },
            ], { duration: 250, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
            destination?.animate([
                { transform: 'scale(1.15) rotate(45deg)', opacity: '1' },
                { transform: 'translateX(-40px) scale(0.9) rotate(45deg)', opacity: '0' },
            ], { duration: 250, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
            fill?.animate([
                { width: `${48 + Math.abs(dragX)}px`, opacity: '0.35' },
                { width: '96px', opacity: '0' },
            ], { duration: 250, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        }
        resetDestinationFeedback();
        button.style.transition = mode === 'release' ? 'transform 160ms ease-out, filter 160ms ease-out, box-shadow 160ms ease-out, background-color 160ms ease-out, color 160ms ease-out' : '';
        button.style.removeProperty('--slide-x');
        button.style.filter = '';
        button.style.boxShadow = '';
        button.style.backgroundColor = '';
        button.style.color = '';
        const primaryIcon = button.querySelector('svg');
        if (primaryIcon) {
            primaryIcon.style.transition = '';
            primaryIcon.style.transform = '';
            primaryIcon.style.scale = '';
        }
        if (fill) {
            fill.style.transition = '';
            fill.style.width = '48px';
            fill.style.backgroundColor = '';
            fill.style.opacity = '';
        }
    };

    const clearGesture = (event: React.PointerEvent<HTMLButtonElement>) => {
        const gesture = gestureRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        if (event.type === 'pointercancel' && gesture.triggered) slidePanel?.close();
        gestureRef.current = null;
        resetDragFeedback();
    };

    return (
        <div className={`relative w-12 h-12 transition-all duration-300 transform ${motionClass}`}
            onPointerEnter={slidePanel?.open ? slidePanel.cancel : undefined}
            onPointerLeave={event => {
                if (slidePanel?.open && event.pointerType === 'mouse' && !event.buttons) slidePanel.leaveTrack();
            }}
            onMouseLeave={() => { if (supportsHover) setShowGuideLine(false); }}>
            {onSlide && !slidePanel?.open && (!slidePanel || isDragging) && <div
                style={{ width: '96px', transition: 'opacity 200ms ease-out' }}
                className={`absolute right-0 top-0 h-12 rounded-full border pointer-events-none z-0 ${guideVisible || isDragging ? 'opacity-100' : 'opacity-0'} ${isDaylight ? 'border-black/10 bg-black/5' : 'border-white/10 bg-white/5'}`}
            >
                <motion.div
                    className="absolute left-3.5 top-[17px] w-3.5 h-3.5 pointer-events-none flex items-center justify-center"
                    animate={showGuideLine ? { x: [0, -4, 0], opacity: [0.45, 0.85, 0.45] } : { x: 0, opacity: 0.45 }}
                    transition={showGuideLine ? { duration: 1.5, repeat: Infinity, ease: 'easeInOut' } : undefined}
                >
                    <div ref={trackEndIconRef} style={{ color: isDaylight ? '#000000' : '#ffffff' }} className="w-full h-full flex items-center justify-center" title={slideTitle}>
                        <SlideIcon size={14} />
                    </div>
                </motion.div>
                <div ref={trackFillRef} style={{ width: '48px' }} className={`absolute right-0 top-0 bottom-0 rounded-full pointer-events-none ${isDaylight ? 'bg-black/10' : 'bg-white/10'}`} />
            </div>}
            {slidePanel?.open && !disabled && (
                <span aria-hidden="true" data-testid="wall-lyric-style" className="absolute right-full top-0 h-12 w-12" />
            )}
            <button
                ref={buttonRef}
                type="button"
                disabled={disabled}
                onPointerDown={(event) => {
                    // The compact wall still needs its slide-only style chooser.
                    if (disabled || (docked && !slidePanel) || event.button !== 0 || !event.isPrimary || gestureRef.current) return;
                    suppressClickRef.current = false;
                    setShowGuideLine(false);
                    if (!onSlide || slidePanel?.open) return;
                    gestureRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, triggered: false };
                    setIsDragging(!slidePanel);
                    setDragFeedback(0);
                    event.currentTarget.setPointerCapture?.(event.pointerId);
                }}
                onPointerMove={(event) => {
                    const gesture = gestureRef.current;
                    if (!gesture || gesture.pointerId !== event.pointerId || !onSlide || !event.buttons) return;
                    if (gesture.triggered) return;
                    const deltaX = event.clientX - gesture.startX;
                    const deltaY = event.clientY - gesture.startY;
                    const intent = panelSlideIntent(deltaX, deltaY);
                    const sliding = intent === 'slide' || intent === 'open';
                    if (slidePanel && intent !== 'press') suppressClickRef.current = true;
                    if (slidePanel && isDragging !== sliding) setIsDragging(sliding);
                    setDragFeedback(!slidePanel || sliding ? deltaX : 0);
                    if (intent === 'open') {
                        gesture.triggered = true;
                        suppressClickRef.current = true;
                        event.preventDefault();
                        if (slidePanel) setDragFeedback(-MAX_DRAG);
                        else resetDragFeedback('trigger', deltaX);
                        onSlide();
                    }
                }}
                onPointerUp={clearGesture}
                onPointerCancel={clearGesture}
                onLostPointerCapture={clearGesture}
                onMouseEnter={() => { if (supportsHover && !docked && !slidePanel && onSlide) setShowGuideLine(true); }}
                onClick={(event) => {
                    if (suppressClickRef.current && event.detail !== 0) {
                        suppressClickRef.current = false;
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    onActivate();
                }}
                style={{
                    touchAction: !onSlide || (docked && !slidePanel) ? undefined : 'none',
                    transform: slidePanel?.open ? `translateX(-${MAX_DRAG}px)` : 'translateX(var(--slide-x, 0px))',
                }}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 transform border-none absolute right-0 top-0 z-10 disabled:opacity-40 disabled:cursor-default ${docked
                    ? `bg-transparent ${isDaylight ? 'text-zinc-900 hover:bg-black/5' : 'text-white hover:bg-white/10'}`
                    : `shadow-lg backdrop-blur-md ${isDaylight ? 'bg-white/70 text-zinc-900' : 'bg-black/40 text-white'}`}`}
                title={title}
                aria-label={title}
            >
                <Icon size={20} />
            </button>
        </div>
    );
};
