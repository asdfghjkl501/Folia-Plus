import { Lightbulb, LightbulbOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLatticeSettingsStore } from '../../../stores/useLatticeSettingsStore';

export function MobileWallLight() {
    const { t } = useTranslation();
    const on = useLatticeSettingsStore(state => state.latticeLightsOn);
    const toggle = useLatticeSettingsStore(state => state.handleToggleLatticeLights);
    const label = t(on ? 'home.latticeLightsOff' : 'home.latticeLightsOn');
    return (
        <button type="button" className="bravais-seam-icon folia-mobile-light"
            data-bravais-seam-action="mobile-light" aria-label={label} title={label}
            aria-pressed={on} onClick={() => toggle(!on)}>
            {on ? <Lightbulb aria-hidden /> : <LightbulbOff aria-hidden />}
        </button>
    );
}
