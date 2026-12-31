import type { OnlineGridViewCollectionDescriptor } from '../collection.contract';

// src/library/core/collection/resource/mobileChartCatalog.ts
// 手机端首页「自由音乐」的四个公开榜单：只有数据与描述符，不含请求和状态。
// 资源在 mobileCharts.service.ts，React 绑定在 useMobileChartCovers.ts；suite 只读这里的纯数据（D206）。

export const mobileCharts = [
    { id: '3778678', name: '热歌榜' },
    { id: '3779629', name: '新歌榜' },
    { id: '2884035', name: '原创榜' },
    { id: '19723756', name: '飙升榜' },
];

export const mobileChartDescriptors: OnlineGridViewCollectionDescriptor[] = mobileCharts.map(chart => ({
    ...chart, type: 'playlist', source: 'online', providerId: 'ziyou',
}));
