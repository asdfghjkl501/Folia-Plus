import React from 'react';
import { useAppViewStore } from '../../stores/useAppViewStore';
import { isFoliaMobileSurface } from '../../utils/appSurface';
import UnifiedPanel from '../UnifiedPanel';
import type { PlayerPanelViewModel } from './player-panel/buildPlayerPanelModel';
import { countRender } from '../../dev/renderCount';

// App-level entry for the player side panel backed by a view model.
type PlayerPanelProps = {
    model: PlayerPanelViewModel;
};

const PlayerPanel: React.FC<PlayerPanelProps> = ({ model }) => {
    countRender('PlayerPanel');
    return isFoliaMobileSurface ? <MobilePlayerPanel model={model} /> : <UnifiedPanel {...model.panelProps} />;
};

const MobilePlayerPanel: React.FC<PlayerPanelProps> = ({ model }) => {
    const { isOpen, onTabChange } = model.panelProps.playback;
    const tab = useAppViewStore(state => state.panelTab);
    const wasOpen = React.useRef(false);
    React.useLayoutEffect(() => {
        const opening = isOpen && !wasOpen.current;
        wasOpen.current = isOpen;
        if (isOpen && tab !== 'controls' && (opening || tab !== 'account')) {
            onTabChange('controls');
        }
    }, [isOpen, tab, onTabChange]);
    return <UnifiedPanel {...model.panelProps} />;
};

// Memoised: see the note in Home.tsx. `playerPanelModel` is the only prop, so this holds exactly
// as long as that memo does.
export default React.memo(PlayerPanel);
