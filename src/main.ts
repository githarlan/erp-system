import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import pinia from './stores'
import App from './App.vue'
import router from './router'
import { permission } from './directives/permission'
import './styles/index.css'

const app = createApp(App)

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component as never)
}

app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.directive('permission', permission)

app.mount('#app')
