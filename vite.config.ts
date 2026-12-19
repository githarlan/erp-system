import path from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import viteCompression from 'vite-plugin-compression'

export default defineConfig(({ command }) => {
  // build 模式用 sass 按需（产物更小），dev 用 false（手动全量引 CSS 更快）
  const importStyle = command === 'build' ? 'sass' : false

  return {
    plugins: [
      vue(),
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia'],
        dts: 'src/types/auto-imports.d.ts',
        include: [/\.vue$/, /\.vue\?vue/, /\.ts$/, /\.tsx$/],
        resolvers: [ElementPlusResolver({ importStyle })]
      }),
      Components({
        dirs: ['src/components'],
        extensions: ['vue'],
        deep: true,
        include: [/\.vue$/, /\.vue\?vue/, /\.tsx$/],
        exclude: [/[\\/]node_modules[\\/]/, /[\\/]\.git[\\/]/],
        resolvers: [ElementPlusResolver({ importStyle })],
        dts: 'src/types/components.d.ts'
      }),
      viteCompression({
        algorithm: 'gzip',
        threshold: 10240,
        deleteOriginFile: false,
        verbose: false
      })
    ],
    optimizeDeps: {
      include: [
        'vue',
        'vue-router',
        'pinia',
        'axios',
        'element-plus',
        'element-plus/es/locale/lang/zh-cn',
        '@element-plus/icons-vue'
      ]
    },
    base: '/',
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src')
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
              if (id.includes('echarts') || id.includes('zrender')) {
                return 'echarts'
              }
              if (id.includes('xlsx')) {
                return 'xlsx'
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
      port: 3700,
      open: true,
      proxy: {
        '/api': {
          target: 'http://192.168.0.183:85',
          changeOrigin: true,
          rewrite: (p) => p
        }
      }
    }
  }
})
