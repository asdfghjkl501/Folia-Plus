import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLatticeSettingsStore } from '../../stores/useLatticeSettingsStore';
import { AudioLines, Check, Focus, Layers, Paintbrush, Sparkles, TrendingUp, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useVisualizerSettingsStore } from '../../stores/useVisualizerSettingsStore';
import { VISUALIZER_REGISTRY, getVisualizerModeLabel } from '../visualizer/registry';
import { drawLyricStyleChoiceGlyph, RANDOM_VISUALIZER_CHOICE, selectLyricStyleChoice } from '../visualizer/random/lyricStyleChoices';

import { findWallLyricStyle, WALL_LYRIC_STYLES } from '../../utils/lyrics/wallLyricStyles';

const wallIcons = { spotlight: Focus, rhythm: AudioLines, neon: Sparkles, echo: Layers, ink: Paintbrush, bounce: TrendingUp };

type Props = { onClose: () => void; wall?: boolean };

export default function LyricStylePopover({ onClose, wall = false }: Props) {
    const { t } = useTranslation();
    const panel = useRef<HTMLDivElement>(null);
    const wallStyle = useLatticeSettingsStore(state => state.wallLyricStyle);
    const playerStyle = useVisualizerSettingsStore(state => state.randomVisualizerModePerSong
        ? RANDOM_VISUALIZER_CHOICE : state.visualizerMode);
    const title = t('options.playerControlSlotAction_lyricStyle');
    const current = wall ? wallStyle : playerStyle;
    const modes = wall ? WALL_LYRIC_STYLES.map(style => style.id) : [...VISUALIZER_REGISTRY.map(entry => entry.mode), RANDOM_VISUALIZER_CHOICE];

    useLayoutEffect(() => {
        const element = panel.current;
        if (!element) return;
        const anchor = element.parentElement;
        if (!anchor) return;
        const controls = anchor.closest('.lattice-tools, [data-testid="panel-toggle"]') ?? anchor;
        let frame = 0;
        // The wall pans and zooms with transforms, which ResizeObserver cannot see.
        const place = () => {
            const html = document.documentElement;
            const phone = !wall && html.hasAttribute('data-phone-player');
            const edge = anchor.getBoundingClientRect();
            const poster = wall ? document.querySelector('.lattice-poster.is-expanded')?.getBoundingClientRect() : null;
            let right = edge.right;
            let bottom = edge.bottom;
            let room = right - Math.max(12, (poster?.right ?? 0) + 12);
            let compact = false;
            if (poster && room < 136) {
                // A resized wall can leave the poster off center. Use the free margin without moving the camera.
                const side = innerWidth - poster.right - 24;
                if (side >= 136) {
                    right = innerWidth - 12;
                    room = side;
                } else if (poster.left >= 160) {
                    right = poster.left - 12;
                    room = right - 12;
                } else if (poster.top >= 96) {
                    bottom = poster.top - 6;
                    room = right - 12;
                    compact = true;
                } else if (edge.bottom - poster.bottom >= 62) {
                    room = right - 12;
                    compact = true;
                } else if (poster.left - 24 > side) {
                    right = poster.left - 12;
                    room = right - 12;
                } else {
                    right = innerWidth - 12;
                    room = side;
                }
            }
            if (phone) {
                // The scaled handle's screen rectangle swaps axes on a manual turn.
                const surface = document.getElementById('root');
                room = (surface?.clientWidth ?? innerWidth) - 48;
                bottom = (surface?.clientHeight ?? innerHeight) - 84;
            }
            const height = Math.floor(bottom - (compact ? 36 : 48));
            const width = Math.floor(Math.min(296, room));
            const cols = compact || width >= 232 ? 2 : 1;
            const css = element.style;
            if (width < 70 || height < (compact ? 54 : 88)) {
                onClose();
                return;
            }
            const shiftX = `${Math.round(edge.right - right)}px`;
            const shiftY = `${phone ? 0 : Math.round(edge.bottom - bottom)}px`;
            if (css.right !== shiftX) css.right = shiftX;
            if (css.bottom !== shiftY) css.bottom = shiftY;
            if (element.dataset.strip !== String(compact)) element.dataset.strip = String(compact);
            if (element.dataset.narrow !== String(width < 136)) element.dataset.narrow = String(width < 136);
            if (css.width !== `${width}px`) css.width = `${width}px`;
            if (css.maxHeight !== `${Math.min(320, height)}px`) css.maxHeight = `${Math.min(320, height)}px`;
            if (element.dataset.cols !== String(cols)) element.dataset.cols = String(cols);
            if (wall) frame = requestAnimationFrame(place);
        };
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !controls.contains(event.target)) onClose();
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            onClose();
        };
        place();
        element.querySelector<HTMLElement>('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
        const rotation = !wall && document.documentElement.hasAttribute('data-phone-player')
            ? new MutationObserver(place) : null;
        rotation?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-wall-direction'] });
        if (!wall) window.addEventListener('resize', place);
        document.addEventListener('pointerdown', outside, true);
        window.addEventListener('keydown', escape, true);
        return () => {
            rotation?.disconnect();
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', place);
            document.removeEventListener('pointerdown', outside, true);
            window.removeEventListener('keydown', escape, true);
        };
    }, [onClose, wall]);

    return (
        <div className="relative shrink-0" style={{ width: 0, height: 0 }}>
            <motion.div ref={panel} role="group" aria-label={title} data-testid="lyric-style-popover"
                initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={event => event.stopPropagation()} onWheel={event => event.stopPropagation()}
                onPointerDown={event => event.stopPropagation()}
                style={{ containerType: 'inline-size', transformOrigin: 'right bottom' }}
                className="group/styles pointer-events-auto absolute right-0 bottom-0 z-20 flex max-h-80 flex-col overflow-hidden rounded-[22px] border border-white/10 bg-black/75 p-2.5 data-[strip=true]:p-1.5 text-white shadow-xl backdrop-blur-2xl">
                <div className="group-data-[strip=true]/styles:hidden group-data-[narrow=true]/styles:hidden mb-1.5 flex shrink-0 items-center justify-between gap-1 pl-1.5">
                    <span className="truncate text-sm font-semibold">{title}</span>
                    <button type="button" className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20"
                        aria-label={t('ui.close')} onClick={onClose}><X size={15} /></button>
                </div>
                <div className="grid min-h-0 grid-cols-1 gap-1 overflow-y-auto overscroll-contain group-data-[cols=2]/styles:grid-cols-2">
                    {modes.map(mode => {
                        const wallOption = wall ? findWallLyricStyle(mode) : undefined;
                        const Icon = wallOption ? wallIcons[wallOption.id] : null;
                        const name = wallOption ? t(wallOption.label)
                            : mode === RANDOM_VISUALIZER_CHOICE ? t('ui.visualizerRandom') : getVisualizerModeLabel(mode, t);
                        const selected = current === mode;
                        return (
                            <button type="button" key={mode} aria-pressed={selected} data-style-mode={mode}
                                title={name} aria-label={name}
                                onClick={() => {
                                    if (wallOption) {
                                        useLatticeSettingsStore.getState().setWallLyricStyle(wallOption.id);
                                        onClose();
                                        return;
                                    }
                                    selectLyricStyleChoice(mode, value =>
                                        useVisualizerSettingsStore.getState().handleSetVisualizerMode(value, { notify: false }), false);
                                    onClose();
                                }}
                                className="flex h-10 min-w-0 items-center gap-2 rounded-xl bg-white/[0.065] px-2 text-[13px] hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-black">
                                <span className="shrink-0 group-data-[narrow=true]/styles:hidden">{Icon ? <Icon size={17} /> : drawLyricStyleChoiceGlyph(mode)}</span>
                                <span className="truncate">{name}</span>
                                {selected && <Check size={14} className="ml-auto shrink-0 group-data-[narrow=true]/styles:hidden" />}
                            </button>
                        );
                    })}
                </div>
            </motion.div>
        </div>
    );
}
