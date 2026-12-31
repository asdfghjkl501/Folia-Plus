import { defineConfig } from 'vite';
import desktopConfig from './vite.config.ts';

// Reuse Folia's complete web renderer and add the phone entry and preview.
export default defineConfig(async env => {
    const config = await desktopConfig(env);
    return {
        ...config,
        cacheDir: 'node_modules/.vite-mobile',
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
