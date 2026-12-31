import React from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_CONTROL_SLOT_OPTIONS } from '../../../../floating-player/playerControlSlotActions';
import { usePlayerChromeSettingsStore } from '../../../../../stores/usePlayerChromeSettingsStore';
import { Button, Select } from '../../kit';

// The two visible slots use the same swap and persistence rules as the progress bar.
export default function PlayerControlLayoutEditor() {
    const { t } = useTranslation();
    const primary = usePlayerChromeSettingsStore(state => state.playerControlSlotPrimary);
    const secondary = usePlayerChromeSettingsStore(state => state.playerControlSlotSecondary);
    const setSlot = usePlayerChromeSettingsStore(state => state.handleSetPlayerControlSlot);
    const reset = usePlayerChromeSettingsStore(state => state.handleResetPlayerControlLayout);
    const options = PLAYER_CONTROL_SLOT_OPTIONS.map(({ id, labelKey }) => ({ value: id, label: t(labelKey) }));

    return (
        <div data-testid="player-control-layout-editor" className="flex flex-wrap items-end gap-3">
            {(['primary', 'secondary'] as const).map(side => {
                const name = t(side === 'primary' ? 'options.playerControlSlotPrimary' : 'options.playerControlSlotSecondary');
                return (
                    <div key={side} className="flex min-w-32 flex-1 flex-col gap-1.5">
                        <span className="text-xs text-[var(--st-t2)]">{name}</span>
                        <Select name={name} options={options} value={side === 'primary' ? primary : secondary}
                            onChange={value => setSlot(side, value)} />
                    </div>
                );
            })}
            <Button onClick={reset}>{t('options.playerControlLayoutReset')}</Button>
        </div>
    );
}
