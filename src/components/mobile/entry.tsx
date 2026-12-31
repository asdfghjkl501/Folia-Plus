import { readStoredString } from '../../stores/storagePrimitives';
import './desktopMobile.css';

// Start the regular Folia app with the mobile layout and a Folia first visit.
async function startMobile() {
    try {
        if (!readStoredString('last_home_view_tab')) {
            const { useSearchNavigationStore } = await import('../../stores/useSearchNavigationStore');
            useSearchNavigationStore.getState().setHomeViewTab('folia');
        }
    } finally {
        await import('../../index');
        const { startMobileCharts } = await import('../../library/core/collection/resource/mobileCharts.service');
        const stop = startMobileCharts();
        if (import.meta.hot) import.meta.hot.dispose(stop);

    }
}

void startMobile();
