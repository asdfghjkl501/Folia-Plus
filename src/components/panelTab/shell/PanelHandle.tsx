import React from 'react';
import { panelSlideIntent, PANEL_SLIDE_CLAMP_PX } from '../../../utils/panelSlideGesture';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutGrid, Settings2, X } from 'lucide-react';
import LyricStylePopover from '../../shared/LyricStylePopover';
import { useStyleDismiss } from './useStyleDismiss';
import { usePanelSlideFeedback } from './usePanelSlideFeedback';
import type { Theme } from '../../../types';
import { usePlayerBottomBarBottomPx } from '../../../hooks/usePlayerBottomBarBottomPx';
import { usePlayerOverlayObstacle } from '../../../hooks/usePlayerOverlayLayout';
import { holdCompanionHover, releaseCompanionHover, useBottomDockStore, useIsDockCompactWithCapsule } from '../../../stores/useBottomDockStore';

// src/components/panelTab/shell/PanelHandle.tsx
// The round button at the bottom right of the playing page that opens the panel and, white, closes
// it. The lyric-style shortcut opens a compact picker above the handle.

type PanelHandleProps = {
    isOpen: boolean;
    onToggle: () => void;
    theme: Theme;
    isDaylight: boolean;
    showOpenPanelCloseButton: boolean;
    isPanelGuideHotspotActive: boolean;
    hideToggleButton: boolean;
    isCommandPaletteOpen: boolean;
};

const PanelHandle: React.FC<PanelHandleProps> = ({
    isOpen,
    onToggle,
    theme,
    isDaylight,
    showOpenPanelCloseButton,
    hideToggleButton,
    isCommandPaletteOpen,
}) => {
    const [stylesOpen, setStylesOpen] = React.useState(false);
    const closeStyles = React.useCallback(() => setStylesOpen(false), []);
    const dismiss = useStyleDismiss(stylesOpen, closeStyles);
    const [isDragging, setIsDragging] = React.useState(false);
    const bottomBarBottomPx = usePlayerBottomBarBottomPx();
    // The button is in the way of a mod's player layout, as the open panel above it is.
    const { ref: layoutRef, invalidate: invalidateLayout } = usePlayerOverlayObstacle('panel-toggle', 'panel');
    const supportsHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const slideRef = React.useRef<{ pointerId: number; startX: number; startY: number; triggered: boolean; } | null>(null);
    const suppressToggleClickRef = React.useRef(false);
    const { toggleButtonRef, trackEndIconRef, trackFillRef, setToggleButtonDragFeedback, resetToggleButtonDragFeedback }
        = usePanelSlideFeedback(theme.accentColor);
    // Compact mode scales the handle. Pointer distances stay in screen pixels.
    const isDocked = useIsDockCompactWithCapsule();
    const canOpenLyricStyle = !isOpen && !stylesOpen;
    React.useEffect(() => {
        if (isOpen || hideToggleButton || isCommandPaletteOpen) closeStyles();
    }, [isOpen, hideToggleButton, isCommandPaletteOpen, closeStyles]);
    // 按钮这一刻画不画（下面 AnimatePresence 的条件）。它被拿掉时浏览器不会补发 pointerleave：
    // 不在这里清掉，胶囊会一直当作还在悬停、一直展开着。
    const isButtonShown = !hideToggleButton && (!isOpen || showOpenPanelCloseButton) && !isCommandPaletteOpen;
    React.useEffect(() => {
        if (!isButtonShown) {
            slideRef.current = null;
            setIsDragging(false);
            releaseCompanionHover(true);
        }
    }, [isButtonShown]);
    React.useEffect(() => {
        if (hideToggleButton) return undefined;
        const store = useBottomDockStore.getState();
        store.setCompanion('panel-toggle', true);
        return () => {
            useBottomDockStore.getState().setCompanion('panel-toggle', false);
            releaseCompanionHover(true);
        };
    }, [hideToggleButton]);
    const toggleButtonMotionClass = (stylesOpen || isOpen || isDragging || isDocked)
        ? 'translate-x-0 opacity-100'
        : supportsHover
            ? 'translate-x-1/2 opacity-60 group-hover:translate-x-0 group-hover:opacity-100 md:translate-x-0 md:opacity-100 md:hover:scale-105'
            : 'translate-x-1/2 opacity-60';
    const handleToggleButtonPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0 || !event.isPrimary || slideRef.current) return;
        suppressToggleClickRef.current = false;
        if (!canOpenLyricStyle) return;
        slideRef.current = {
            pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, triggered: false,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
    };
    const handleToggleButtonPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        const gesture = slideRef.current;
        if (!canOpenLyricStyle || !gesture || gesture.pointerId !== event.pointerId || gesture.triggered || !event.buttons) return;
        const turn = document.documentElement.dataset.wallTurn;
        const screenX = event.clientX - gesture.startX;
        const screenY = event.clientY - gesture.startY;
        const dx = turn === 'landscape' ? screenY : turn === 'portrait' ? -screenY : screenX;
        const dy = turn === 'landscape' ? -screenX : turn === 'portrait' ? screenX : screenY;
        const intent = panelSlideIntent(dx, dy);
        if (intent !== 'press') suppressToggleClickRef.current = true;
        if (intent === 'open') {
            gesture.triggered = true;
            event.preventDefault();
            dismiss.cancel();
            setIsDragging(false);
            resetToggleButtonDragFeedback();
            setStylesOpen(true);
            return;
        }
        const sliding = intent === 'slide';
        if (sliding !== isDragging) setIsDragging(sliding);
        setToggleButtonDragFeedback(sliding ? dx : 0);
    };
    const handleCompanionPointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
        dismiss.cancel();
        if (isDocked && event.pointerType !== 'touch') {
            holdCompanionHover();
        }
    };
    const handleCompanionPointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'touch') {
            if (!event.buttons) dismiss.leave();
            releaseCompanionHover();
        }
    };
    const clearToggleButtonGesture = (event: React.PointerEvent<HTMLButtonElement>) => {
        const gesture = slideRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;
        if (event.type === 'pointercancel' && gesture.triggered) closeStyles();
        slideRef.current = null;
        setIsDragging(false);
        resetToggleButtonDragFeedback();
    };
    const handleToggleButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        if (suppressToggleClickRef.current && event.detail !== 0) {
            suppressToggleClickRef.current = false;
            event.preventDefault();
            event.stopPropagation();
            return;
        }

        if (stylesOpen) closeStyles();
        else onToggle();
    };

    return (
        <AnimatePresence>
            {isButtonShown && (
                <motion.div
                    initial={{ opacity: 0, x: 20, y: 12, scale: 0.92 }}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={isCommandPaletteOpen
                        ? { opacity: 0, x: 0, y: 0, scale: 1 }
                        : { opacity: 0, x: 20, y: 12, scale: 0.92 }
                    }
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                    data-testid="panel-toggle"
                    ref={layoutRef}
                    onUpdate={invalidateLayout}
                    // 挂上、取下只动 CSS 的 translate / scale，尺寸观察和 framer 的 onUpdate 都不会响：
                    // 平移走完再请模组的 player.layout 量一次，不然它拿到的是半路的位置。
                    onTransitionEnd={invalidateLayout}
                    style={{ bottom: bottomBarBottomPx }}
                    className={`dock-companion dock-companion--panel ${isDocked ? 'is-docked' : ''} pointer-events-auto fixed right-0 z-[60] pr-4 md:pr-8 group w-20 flex justify-end`}
                    onPointerEnter={handleCompanionPointerEnter}
                    onPointerLeave={handleCompanionPointerLeave}
                >
                    {/* Wrapper for both track and button to guarantee perfect alignment across browsers */}
                    <div className={`relative w-12 h-12 transition-all duration-300 transform ${toggleButtonMotionClass}`}>
                        {stylesOpen && (
                            <div className="absolute right-0 bottom-0 h-[60px] w-24" onPointerEnter={dismiss.cancel}>
                                <div className="absolute right-0 top-0">
                                    <LyricStylePopover onClose={closeStyles} />
                                </div>
                            </div>
                        )}
                        {canOpenLyricStyle && isDragging && (
                            <div aria-hidden="true" className={`absolute right-0 top-0 h-12 w-24 rounded-full border pointer-events-none
                                ${isDaylight ? 'border-black/10 bg-black/5' : 'border-white/10 bg-white/5'}`}>
                                <div ref={trackFillRef} className={`absolute right-0 inset-y-0 w-12 rounded-full
                                    ${isDaylight ? 'bg-black/10' : 'bg-white/10'}`} />
                                <span ref={trackEndIconRef} className="absolute left-0 top-0 grid h-12 w-12 place-items-center opacity-70">
                                    <LayoutGrid size={16} />
                                </span>
                            </div>
                        )}
                        <button
                            data-panel-toggle-button
                            ref={toggleButtonRef}
                            type="button"
                            onPointerDown={handleToggleButtonPointerDown}
                            onPointerMove={handleToggleButtonPointerMove}
                            onPointerUp={clearToggleButtonGesture}
                            onPointerCancel={clearToggleButtonGesture}
                            onLostPointerCapture={clearToggleButtonGesture}
                            onClick={handleToggleButtonClick}
                            style={{
                                touchAction: canOpenLyricStyle ? 'none' : undefined,
                                transform: stylesOpen ? `translateX(-${PANEL_SLIDE_CLAMP_PX}px)` : 'translateX(var(--slide-x, 0px))',
                            }}
                            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 transform
                                border-none absolute right-0 top-0 z-10 ${isOpen || stylesOpen
                    ? 'bg-white text-black shadow-lg'
                    : isDocked
                    // 挂在胶囊上：胶囊的玻璃就是它的底，不再叠一层自己的。
                        ? `bg-transparent ${isDaylight ? 'text-zinc-900 hover:bg-black/5' : 'text-white hover:bg-white/10'}`
                        : `shadow-lg backdrop-blur-md ${isDaylight ? 'bg-white/70 text-zinc-900' : 'bg-black/40 text-white'}`}`}
                        >
                            {isOpen || stylesOpen ? <X size={20} /> : <Settings2 size={20} />}
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default PanelHandle;
