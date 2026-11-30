import { sveltekit } from '@sveltejs/kit/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const webRoot = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [sveltekit()],
  ssr: {
    noExternal: ['typeorm', 'class-transformer', 'class-validator'],
  },
  resolve: {
    alias: {
      '@fieldvision/shared': path.join(webRoot, 'shared'),
    },
  },
})