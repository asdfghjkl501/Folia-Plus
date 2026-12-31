import React, { useLayoutEffect } from 'react';
import { useAppChromeStore } from '../../stores/useAppChromeStore';
import { setIsPanelOpen } from '../../stores/useAppViewStore';
import { useWallDirection, WallOrientation } from './WallOrientation';
import './phonePlayerChrome.css';

export function PhonePlayerChrome() {
    const direction = useWallDirection();
    useLayoutEffect(() => {
        const root = document.documentElement;
        const setHidden = useAppChromeStore.getState().setIsPlayerChromeHidden;
        let timer: number | undefined;
        const held = new Set<number>();
        const hide = () => {
            root.dataset.playerIdle = 'true';
            setIsPanelOpen(false);
            setHidden(true);
        };
        const reveal = () => {
            window.clearTimeout(timer);
            if (root.dataset.playerIdle) {
                delete root.dataset.playerIdle;
                setHidden(false);
            }
            if (direction === 'landscape' && !held.size) timer = window.setTimeout(hide, 5000);
        };
        const down = (event: PointerEvent) => { held.add(event.pointerId); reveal(); };
        const release = (event: PointerEvent) => { held.delete(event.pointerId); reveal(); };
        const blur = () => {
            if (held.size) {
                held.clear();
                reveal();
            }
        };
        root.dataset.phonePlayer = 'true';
        setHidden(false);
        reveal();
        window.addEventListener('pointerdown', down, true);
        window.addEventListener('pointerup', release, true);
        window.addEventListener('pointercancel', release, true);
        window.addEventListener('pointermove', reveal, true);
        window.addEventListener('wheel', reveal, true);
        window.addEventListener('keydown', reveal, true);
        window.addEventListener('blur', blur);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('pointerdown', down, true);
            window.removeEventListener('pointerup', release, true);
            window.removeEventListener('pointercancel', release, true);
            window.removeEventListener('pointermove', reveal, true);
            window.removeEventListener('wheel', reveal, true);
            window.removeEventListener('keydown', reveal, true);
            window.removeEventListener('blur', blur);
            delete root.dataset.phonePlayer;
            delete root.dataset.playerIdle;
            setHidden(false);
        };
    }, [direction]);
    return <WallOrientation />;
}
