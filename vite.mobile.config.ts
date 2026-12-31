import { defineConfig, type PluginOption } from 'vite';
import desktopConfig from './vite.config.ts';

// The phone build ships as a web page and inside the Android WebView, where a service worker
// would keep serving the previous release after a new APK is installed. Offline caching is a
// desktop-install feature only, so drop the PWA plugin from this build entirely.
function flattenPlugins(input: unknown): unknown[] {
    if (Array.isArray(input)) return input.flatMap(flattenPlugins);
    return input ? [input] : [];
}

function withoutServiceWorker(plugins: PluginOption[] | undefined): PluginOption[] {
    return flattenPlugins(plugins).filter(plugin => {
        if (!plugin || typeof plugin !== 'object' || !('name' in plugin)) return true;
        const name: unknown = (plugin as { name?: unknown }).name;
        return typeof name !== 'string' || !name.startsWith('vite-plugin-pwa');
    }) as PluginOption[];
}

// Reuse Folia's complete web renderer and add the phone entry and preview.
export default defineConfig(async env => {
    const config = await desktopConfig(env);
    return {
        ...config,
        cacheDir: 'node_modules/.vite-mobile',
        plugins: withoutServiceWorker(config.plugins),
        build: {
            ...config.build,
            rolldownOptions: {
                ...Reflect.get(config.build ?? {}, 'rollupOptions'),
                input: {
                    main: 'index.html',
                    mobile: 'mobile.html',
                    preview: 'mobile-preview.html',
                    stageClient: 'stage-client.html',
                    modExport: 'mod-export.html',
                },
            },
        },
    };
});
