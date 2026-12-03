import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

import adapter from '@sveltejs/adapter-static';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			alias: { $lib: 'src/lib' }
		})
	],
	build: {
		sourcemap: true
	},
	ssr: {
		noExternal: ['maplibre-gl']
	}
});
