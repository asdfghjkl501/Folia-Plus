import { useRef } from 'react';
import { PANEL_SLIDE_CLAMP_PX, PANEL_SLIDE_TRACK_BASE_PX, PANEL_SLIDE_TRIGGER_PX } from '../../../utils/panelSlideGesture';

// Paint drag feedback directly on the control so pointer moves need no React render.
export const usePanelSlideFeedback = (accentColor: string) => {
    const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
    const trackEndIconRef = useRef<HTMLSpanElement | null>(null);
    const trackFillRef = useRef<HTMLDivElement | null>(null);

    const setDestinationFeedback = (progress: number) => {
        const iconContainer = trackEndIconRef.current;
        if (!iconContainer) {
            return;
        }

        iconContainer.style.opacity = String(0.35 + progress * 0.65);
        iconContainer.style.transform = `scale(${1.0 + progress * 0.15}) rotate(${progress * 45}deg)`;

        if (progress >= 1) {
            iconContainer.style.color = accentColor;
        } else {
            iconContainer.style.color = '';
        }
    };
    const resetDestinationFeedback = () => {
        const iconContainer = trackEndIconRef.current;
        if (!iconContainer) {
            return;
        }

        iconContainer.style.transition = 'opacity 150ms ease-out, transform 150ms ease-out, color 150ms ease-out';
        iconContainer.style.opacity = '0.35';
        iconContainer.style.transform = 'scale(1) rotate(0deg)';
        iconContainer.style.color = '';
    };
    const setToggleButtonDragFeedback = (deltaX: number) => {
        const button = toggleButtonRef.current;
        if (!button) {
            return;
        }

        const dragX = Math.max(-PANEL_SLIDE_CLAMP_PX, Math.min(0, deltaX));
        const progress = Math.min(1, Math.abs(dragX) / PANEL_SLIDE_TRIGGER_PX);
        button.style.transition = 'none';
        button.style.setProperty('--slide-x', `${dragX}px`);
        button.style.filter = `brightness(${1 + progress * 0.18})`;

        const icon = button.querySelector('svg');
        if (icon) {
            icon.style.transform = `rotate(${progress * -180}deg)`;
            icon.style.scale = String(1 - progress * 0.1);
        }

        if (progress >= 1) {
            button.style.backgroundColor = accentColor;
            button.style.color = '#ffffff';
            button.style.boxShadow = `0 0 16px ${accentColor}66, 0 18px 42px rgba(0, 0, 0, ${0.24 + progress * 0.16})`;
        } else {
            button.style.backgroundColor = '';
            button.style.color = '';
            button.style.boxShadow = `0 18px 42px rgba(0, 0, 0, ${0.24 + progress * 0.16})`;
        }

        // update osu! Slider Track Fill
        const trackFill = trackFillRef.current;
        if (trackFill) {
            trackFill.style.transition = 'none';
            trackFill.style.width = `${PANEL_SLIDE_TRACK_BASE_PX + Math.abs(dragX)}px`;
            if (progress >= 1) {
                trackFill.style.backgroundColor = accentColor;
                trackFill.style.opacity = '0.35';
            } else {
                trackFill.style.backgroundColor = '';
                trackFill.style.opacity = '';
            }
        }

        const iconContainer = trackEndIconRef.current;
        if (iconContainer) {
            iconContainer.style.transition = 'none';
        }

        setDestinationFeedback(progress);
    };
    const resetToggleButtonDragFeedback = () => {
        const button = toggleButtonRef.current;
        if (!button) return;
        resetDestinationFeedback();
        button.style.transition = 'transform 160ms ease-out, filter 160ms ease-out, box-shadow 160ms ease-out, background-color 160ms ease-out, color 160ms ease-out';
        button.style.removeProperty('--slide-x');
        button.style.filter = '';
        button.style.boxShadow = '';
        button.style.backgroundColor = '';
        button.style.color = '';

        const icon = button.querySelector('svg');
        if (icon) {
            icon.style.transition = 'transform 160ms ease-out, scale 160ms ease-out';
            icon.style.transform = '';
            icon.style.scale = '';
        }

        const trackFill = trackFillRef.current;
        if (trackFill) {
            trackFill.style.transition = 'width 160ms ease-out, background-color 160ms ease-out, opacity 160ms ease-out';
            trackFill.style.width = `${PANEL_SLIDE_TRACK_BASE_PX}px`;
            trackFill.style.backgroundColor = '';
            trackFill.style.opacity = '';
        }
    };

    return { toggleButtonRef, trackEndIconRef, trackFillRef, setToggleButtonDragFeedback, resetToggleButtonDragFeedback };
};
