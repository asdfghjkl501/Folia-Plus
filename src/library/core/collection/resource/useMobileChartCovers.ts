import { useEffect, useSyncExternalStore } from 'react';
import { isFoliaMobileSurface } from '../../../../utils/appSurface';
import { getChartCovers, refreshMobileCharts, subscribeChartCovers } from './mobileCharts.service';

// src/library/core/collection/resource/useMobileChartCovers.ts
// 手机端首页榜单封面的 React 绑定：suite 经这里读封面并触发刷新，不直接 import 资源 service（D206）。

export function useMobileChartCovers(active: boolean) {
    const covers = useSyncExternalStore(subscribeChartCovers, getChartCovers, getChartCovers);
    useEffect(() => {
        if (isFoliaMobileSurface && active && !document.hidden && !Object.keys(getChartCovers()).length) {
            void refreshMobileCharts();
        }
    }, [active]);
    return covers;
}
