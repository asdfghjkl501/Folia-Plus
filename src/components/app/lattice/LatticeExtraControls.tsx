import type { ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { resolvePlayerControlSlot, type PlayerControlSlotActionId } from '../../floating-player/playerControlSlotActions';
import { useLatticePlaybackActions } from './LatticePlaybackProvider';
import { usePlayerChromeSettingsStore } from '../../../stores/usePlayerChromeSettingsStore';

// Keep transport buttons available when neither configured slot provides them.

type Props = { disabled: boolean; revealed: boolean; playButton: ReactNode };

export default function LatticeExtraControls({ disabled, revealed, playButton }: Props) {
    const { t } = useTranslation();
    const context = useLatticePlaybackActions();
    const primary = usePlayerChromeSettingsStore(state => state.playerControlSlotPrimary);
    const secondary = usePlayerChromeSettingsStore(state => state.playerControlSlotSecondary);
    const slots = [primary, secondary];
    const renderAction = (action: PlayerControlSlotActionId) => {
        const slot = resolvePlayerControlSlot(action, context);
        const Icon = slot.icon;
        return <button type="button" data-action={action} className={slot.active ? 'is-active' : ''}
            disabled={disabled || slot.disabled}
            onClick={event => slot.onActivate(event.currentTarget.getBoundingClientRect())}
            aria-label={t(slot.labelKey)} title={t(slot.labelKey)}
            aria-pressed={action === 'loop' ? slot.active : undefined}>
            <Icon size={20} fill={slot.filled ? 'currentColor' : 'none'} />
        </button>;
    };

    return (
        <>
            <div className="lattice-chrome-details" inert={!revealed} aria-hidden={!revealed}>
                <div className="lattice-chrome-actions">
                    {renderAction(primary)}
                    {!slots.includes('prev') && renderAction('prev')}
                </div>
            </div>
            {playButton}
            <div className="lattice-chrome-details" inert={!revealed} aria-hidden={!revealed}>
                <div className="lattice-chrome-actions">{!slots.includes('next') && renderAction('next')}</div>
            </div>
            {renderAction(secondary)}
            {context.isFmMode && (
                <div className="lattice-chrome-details" inert={!revealed} aria-hidden={!revealed}>
                    <div className="lattice-chrome-actions">
                        <button type="button" data-action="dislike" disabled={disabled || !context.canDislike}
                            onClick={context.onDislike} aria-label={t('ui.trashDislike')} title={t('ui.trashDislike')}>
                            <Trash2 size={20} />
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
