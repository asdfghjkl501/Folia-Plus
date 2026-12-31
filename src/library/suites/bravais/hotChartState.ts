import { useBravaisSeamStore } from './bravaisSeamLevel';
import { useLayoutEffect } from 'react';
import { create } from 'zustand';
import { isFoliaMobileSurface } from '../../../utils/appSurface';
import type { BravaisLayer } from './bravaisLayer';
import type { BravaisSeamContentVariant } from './bravaisSeamTarget';
import { BRAVAIS_SEAM_ROW_SPINE_HEIGHT } from './bravaisConstants';

// collectionKey uses source:type:id, or online:provider:type:id.
export const isSongList = (key: string) => {
    const parts = key.split(':');
    return parts[parts[0] === 'online' ? 2 : 1] === 'playlist';
};
type Size = 'closed' | 'normal';
type ChartState = { favoriteKey?: string; poster?: string; size: Size; songOffset: number; landscape: boolean; height: number; directory: boolean | 'saved' };

export const isMobileSongWall = (layer?: BravaisLayer | null) =>
    isFoliaMobileSurface && layer?.surface === 'collection' && isSongList(layer.key);

export const isMobileChartRow = (layer: BravaisLayer | null, row: boolean, variant: BravaisSeamContentVariant) =>
    row && isMobileSongWall(layer) && (variant === 'full' || variant === 'spine');

export const useChartRow = create<ChartState>(()=>({size:'closed',songOffset:0,landscape:false,height:0,directory:false}));

export function useMobileDirectory(layer: BravaisLayer | null, row: boolean, variant: BravaisSeamContentVariant) {
    const show = useChartRow(state => state.directory);
    return isFoliaMobileSurface && Boolean(show) && row && layer?.key === 'home:folia'
        && (variant === 'home' || variant === 'home-spine');
}

function openPanel(directory: ChartState['directory']) {
    const seam = useBravaisSeamStore.getState();
    if (seam.level === 'hidden') seam.restore();
    useChartRow.setState({ directory, size: 'normal', songOffset: 0, poster: undefined });
}

export const showDirectory = (directory: ChartState['directory']) => {
    if (directory) openPanel(directory);
    else useChartRow.setState({ directory: false });
};

export function useMobileChartEntry(layer: BravaisLayer | null) {
    const key = isMobileSongWall(layer) ? layer?.key : undefined;
    useLayoutEffect(() => {
        if (key) openPanel(useChartRow.getState().directory);
    }, [key]);
}

// Keep the footer above the mini player. The landscape list fits five rows in the remaining height.
export function mobilePanelHeight(height: number) {
    const room = height - Math.min(156, Math.max(128, Math.round(height * 0.25)));
    const preferred = Math.min(620, Math.max(488, Math.round(height * 0.68)));
    return Math.max(BRAVAIS_SEAM_ROW_SPINE_HEIGHT, Math.min(room, preferred));
}

export function useChartRowHeight(key: string | null) {
    const active = key !== null;
    const height = useChartRow(state=>active ? state.height : 0);
    const size = useChartRow(state=>active ? state.size : 'closed');
    useLayoutEffect(()=>{
        if(!active) return;
        const root = document.getElementById('root');
        const measure = () => {
            const height = root?.clientHeight || window.innerHeight;
            const width = root?.clientWidth || window.innerWidth;
            const current = useChartRow.getState();
            const next = {height, landscape: width > height};
            if (current.height !== next.height || current.landscape !== next.landscape) useChartRow.setState(next);
        };
        const observer = root ? new ResizeObserver(measure) : null;
        if (root) observer?.observe(root);
        measure();
        useChartRow.setState({size:'normal',songOffset:0});
        window.addEventListener('resize', measure);
        return ()=>{
            observer?.disconnect();
            window.removeEventListener('resize',measure);
            useChartRow.setState({size:'closed',songOffset:0});
        };
    },[active,key]);
    if(!active) return undefined;
    if(size==='closed') return BRAVAIS_SEAM_ROW_SPINE_HEIGHT;
    return mobilePanelHeight(height);
}
