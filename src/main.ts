import { createApp } from 'vue'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import pinia from './stores'
import App from './App.vue'
import router from './router'
import { permission } from './directives/permission'
import './utils/table-v2-resize'
import './styles/index.scss'
// dev 模式手动全量引 element-plus CSS（比 sass 按需编译快一个数量级）
// build 模式下 vite.config.ts 的 importStyle='sass' 会按需引入，这行不影响体积
import 'element-plus/dist/index.css'

const app = createApp(App)

// 全局注册 element-plus 图标（项目大量用 <component :is="iconName" /> 动态渲染）
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component as never)
}

app.use(pinia)
app.use(router)

app.directive('permission', permission)

app.mount('#app')
