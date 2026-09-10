import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import viteCompression from 'vite-plugin-compression'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      imports: ['vue', 'vue-router', 'pinia'],
      dts: 'src/types/auto-imports.d.ts',
      include: [/\.vue$/, /\.vue\?vue/, /\.ts$/, /\.tsx$/],
      resolvers: [ElementPlusResolver()]
    }),
    Components({
      dirs: ['src/components'],
      extensions: ['vue'],
      deep: true,
      resolvers: [ElementPlusResolver()],
      dts: 'src/types/components.d.ts'
    }),
    viteCompression({
      algorithm: 'gzip',
      threshold: 10240,
      deleteOriginFile: false,
      verbose: true
    })
  ],
  base: '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 1000,
    reportCompressedSize: false,
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.message && warning.message.includes('#__PURE__')) return
        warn(warning)
      },
      output: {
        assetFileNames: (assetInfo) => {
          const extname = path.extname(assetInfo.name || '').toLowerCase()
          if (/\.(png|jpe?g|gif|svg|webp|ico)$/.test(extname)) {
            return 'images/[name]-[hash][extname]'
          } else if (/\.(woff2?|eot|ttf|otf)$/.test(extname)) {
            return 'fonts/[name]-[hash][extname]'
          } else if (/\.(css|less|scss|sass|styl)$/.test(extname)) {
            return 'style/[name]-[hash][extname]'
          }
          return 'others/[name]-[hash][extname]'
        },
        chunkFileNames: 'js/[name]-[hash].js',
        entryFileNames: 'js/[name]-[hash].js',
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('element-plus') ||
              id.includes('@element-plus/icons-vue')
            ) {
              return 'element-plus'
            }
            if (id.includes('axios')) {
              return 'utils'
            }
            return 'vendor'
          }
        }
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: 'http://192.168.0.183:85',
        changeOrigin: true,
        rewrite: (p) => p
      }
    }
  }
})
