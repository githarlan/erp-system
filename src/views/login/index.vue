<script setup lang="ts">
import { ref, reactive, onMounted, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { UserFilled, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores'
import { getCaptcha, getCaptchaStatus } from '@/api/auth'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const form = reactive({
  username: '',
  password: '',
  captcha_code: ''
})
const baseRules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' }
  ]
}
const formRef = ref()
const loading = ref(false)
const needCaptcha = ref(false)
const captchaImage = ref('')
const captchaId = ref('')
const captchaLoading = ref(false)
const lockTip = ref('')
const showPassword = ref(false)

const rules = computed(() => {
  if (needCaptcha.value) {
    return {
      ...baseRules,
      captcha_code: [
        { required: true, message: '请输入验证码', trigger: 'blur' },
        { len: 4, message: '验证码为 4 位', trigger: 'blur' }
      ]
    }
  }
  return baseRules
})

watch(needCaptcha, (val) => {
  if (val) {
    fetchCaptcha()
  } else {
    captchaImage.value = ''
    captchaId.value = ''
    form.captcha_code = ''
    lockTip.value = ''
  }
})

async function fetchCaptcha() {
  captchaLoading.value = true
  try {
    const data: any = await getCaptcha()
    captchaImage.value = data?.image || ''
    captchaId.value = data?.captcha_id || ''
  } catch {
    captchaImage.value = ''
    captchaId.value = ''
  } finally {
    captchaLoading.value = false
  }
}

async function checkCaptchaStatus() {
  try {
    const data: any = await getCaptchaStatus()
    needCaptcha.value = !!data?.need_captcha
    if (data?.need_captcha) {
      if (data?.lock_remaining > 0) {
        const mins = Math.ceil(data.lock_remaining / 60)
        lockTip.value = `已连续输错 ${data.fail_count} 次，请 ${mins} 分钟后再试或输入验证码`
      } else {
        lockTip.value = `已连续输错 ${data.fail_count} 次，请输入验证码`
      }
    }
  } catch {
    needCaptcha.value = false
  }
}

async function handleSubmit() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  loading.value = true
  try {
    await userStore.login({
      username: form.username,
      password: form.password,
      ...(needCaptcha.value
        ? { captcha_id: captchaId.value, captcha_code: form.captcha_code }
        : {})
    } as any)
    ElMessage.success('登录成功')
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.replace(redirect)
  } catch (err: any) {
    const resp = err?._response
    if (resp?.data?.need_captcha) {
      needCaptcha.value = true
      form.captcha_code = ''
      if (resp.data.lock_remaining > 0) {
        const mins = Math.ceil(resp.data.lock_remaining / 60)
        lockTip.value = `已连续输错 ${resp.data.fail_count} 次，账号已锁定 ${mins} 分钟，请输入验证码`
      } else if (resp.data.fail_count >= 2) {
        lockTip.value = `已连续输错 ${resp.data.fail_count} 次，请输入验证码继续登录`
      } else {
        lockTip.value = '请输入验证码继续登录'
      }
      fetchCaptcha()
    }
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  checkCaptchaStatus()
})
</script>

<template>
  <div class="login-page">
    <!-- 背景图 -->
    <div class="bg-image"></div>
    <div class="bg-overlay"></div>

    <!-- 内容 -->
    <div class="login-wrapper">
      <!-- 左侧品牌区 -->
      <div class="brand-side">
        <div class="brand-logo">
          <svg viewBox="0 0 64 64" width="44" height="44" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#00d4ff" />
                <stop offset="1" stop-color="#4d6bff" />
              </linearGradient>
            </defs>
            <polygon points="32,4 58,18 58,46 32,60 6,46 6,18" fill="url(#lg)" opacity="0.92" />
            <polygon points="32,16 48,25 48,43 32,52 16,43 16,25" fill="#0a1a34" opacity="0.75" />
            <path d="M24 33 L30 39 L40 27" fill="none" stroke="#00e5ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>ERP System</span>
        </div>
        <h1 class="brand-title">企业资源<br />计划管理平台</h1>
        <p class="brand-desc">
          覆盖采购、库存、财务、销售全流程<br />
          数据驱动，智能协同，高效决策
        </p>
        <ul class="brand-points">
          <li><span></span>进销存一体化</li>
          <li><span></span>财务自动核算</li>
          <li><span></span>AI 智能助手</li>
        </ul>
      </div>

      <!-- 右侧登录卡片 -->
      <div class="login-card">
        <div class="card-head">
          <h2>欢迎回来</h2>
          <p>Welcome back · 请登录您的账号</p>
        </div>
        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          size="large"
          @submit.prevent="handleSubmit"
        >
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="请输入账号" clearable>
              <template #prefix>
                <el-icon class="input-ico"><UserFilled /></el-icon>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              show-password
            >
              <template #prefix>
                <el-icon class="input-ico"><Lock /></el-icon>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item v-if="needCaptcha" prop="captcha_code">
            <div class="captcha-block">
              <div class="captcha-tip">{{ lockTip }}</div>
              <div class="captcha-row">
                <el-input
                  v-model="form.captcha_code"
                  placeholder="请输入验证码"
                  maxlength="4"
                  class="captcha-input"
                >
                  <template #prefix>
                    <el-icon class="input-ico"><Lock /></el-icon>
                  </template>
                </el-input>
                <div
                  class="captcha-img"
                  :class="{ loading: captchaLoading }"
                  @click="fetchCaptcha"
                  title="点击刷新验证码"
                >
                  <img v-if="captchaImage" :src="captchaImage" alt="验证码" />
                  <span v-else>{{ captchaLoading ? '加载中...' : '点击获取' }}</span>
                </div>
              </div>
            </div>
          </el-form-item>

          <div class="form-footer">
            <label class="remember">
              <input type="checkbox" v-model="showPassword" />
              <span>显示密码</span>
            </label>
          </div>

          <button
            type="button"
            class="login-btn"
            :class="{ loading: loading }"
            @click="handleSubmit"
            :disabled="loading"
          >
            <span v-if="!loading">登 录</span>
            <span v-else class="btn-loading">
              <i class="spin"></i> 登录中...
            </span>
          </button>
        </el-form>

        <div class="card-foot">© 2026 ERP System · All Rights Reserved</div>
      </div>
    </div>

    <!-- 底部漂浮粒子装饰 -->
    <div class="particles">
      <span v-for="i in 18" :key="i" :style="particleStyle(i)"></span>
    </div>
  </div>
</template>

<script lang="ts">
function particleStyle(i: number) {
  const size = 2 + (i % 4)
  const left = Math.random() * 100
  const top = Math.random() * 100
  const delay = (i * 0.37).toFixed(2)
  const dur = (6 + (i % 5)).toFixed(1)
  const op = (0.15 + (i % 3) * 0.12).toFixed(2)
  return {
    width: `${size}px`,
    height: `${size}px`,
    left: `${left}%`,
    top: `${top}%`,
    animationDelay: `${delay}s`,
    animationDuration: `${dur}s`,
    opacity: op
  }
}
export default { methods: { particleStyle } }
</script>

<style lang="scss" scoped>
/* ============================ 基础 ============================ */
.login-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  font-family: 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

.bg-image {
  position: absolute;
  inset: 0;
  background: url('/login-bg.jpg') center/cover no-repeat;
  transform: scale(1.04);
  animation: bgKenBurns 22s ease-in-out infinite alternate;
  will-change: transform;
}

@keyframes bgKenBurns {
  from {
    transform: scale(1.02);
  }
  to {
    transform: scale(1.08);
  }
}

.bg-overlay {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(120deg, rgba(3, 10, 30, 0.78) 0%, rgba(3, 10, 30, 0.55) 45%, rgba(3, 10, 30, 0.4) 80%),
    radial-gradient(ellipse at 20% 80%, rgba(0, 180, 255, 0.18), transparent 55%);
}

/* ============================ 主体 ============================ */
.login-wrapper {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 120px;
  height: 100%;
  padding: 40px 80px;
}

/* ============================ 左侧品牌 ============================ */
.brand-side {
  flex: 0 0 380px;
  color: #eaf6ff;
  animation: fadeUp 0.9s ease both;
}

@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.brand-logo {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #ffffff;
  text-shadow: 0 0 20px rgba(0, 200, 255, 0.4);

  span {
    background: linear-gradient(90deg, #ffffff, #00e5ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
}

.brand-title {
  margin: 32px 0 16px;
  font-size: 42px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: 2px;
  color: #ffffff;
  text-shadow: 0 2px 24px rgba(0, 180, 255, 0.25);
}

.brand-desc {
  margin: 0 0 28px;
  font-size: 15px;
  line-height: 1.8;
  color: rgba(210, 230, 250, 0.7);
}

.brand-points {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 14px;
    color: rgba(210, 230, 250, 0.85);
  }

  span {
    width: 18px;
    height: 18px;
    display: inline-block;
    border-radius: 50%;
    background: linear-gradient(135deg, #00d4ff, #4d6bff);
    box-shadow: 0 0 14px rgba(0, 200, 255, 0.6);
    position: relative;

    &::after {
      content: '';
      position: absolute;
      left: 5px;
      top: 9px;
      width: 4px;
      height: 4px;
      background: #fff;
      border-radius: 50%;
    }
  }
}

/* ============================ 登录卡片 ============================ */
.login-card {
  flex: 0 0 420px;
  padding: 44px 40px 32px;
  background: rgba(255, 255, 255, 0.96);
  border-radius: 16px;
  box-shadow:
    0 20px 60px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.7);
  animation: fadeUp 0.9s 0.15s ease both;
  backdrop-filter: blur(24px);
}

.card-head {
  margin-bottom: 28px;
  text-align: center;

  h2 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    color: #1a2b4a;
    letter-spacing: 1px;
  }

  p {
    margin: 8px 0 0;
    font-size: 13px;
    color: #7a8da6;
    letter-spacing: 0.5px;
  }
}

.input-ico {
  color: #4d6bff;
  font-size: 17px;
}

.form-footer {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin: -4px 0 8px;
}

.remember {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #5a6d8a;
  cursor: pointer;

  input {
    accent-color: #4d6bff;
    width: 14px;
    height: 14px;
  }
}

/* ============================ 按钮 ============================ */
.login-btn {
  width: 100%;
  height: 46px;
  margin-top: 10px;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 4px;
  color: #fff;
  cursor: pointer;
  background: linear-gradient(135deg, #4d6bff 0%, #00a8ff 100%);
  box-shadow:
    0 6px 18px rgba(77, 107, 255, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.25);
  transition: all 0.25s ease;
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 60%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
    transition: left 0.6s ease;
  }

  &:hover:not(:disabled)::before {
    left: 120%;
  }

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow:
      0 10px 24px rgba(77, 107, 255, 0.55),
      inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }

  &:active:not(:disabled) {
    transform: translateY(0);
  }

  &.loading,
  &:disabled {
    cursor: not-allowed;
    opacity: 0.85;
  }
}

.btn-loading {
  display: inline-flex;
  align-items: center;
  gap: 8px;

  .spin {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-top-color: #fff;
    animation: spin 0.8s linear infinite;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ============================ 验证码 ============================ */
.captcha-block {
  width: 100%;
}

.captcha-tip {
  font-size: 12px;
  color: #e6a23c;
  margin-bottom: 6px;
  line-height: 1.4;
}

.captcha-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

.captcha-input {
  flex: 1;
}

.captcha-img {
  width: 120px;
  height: 40px;
  border: 1px solid #e4e9f0;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(135deg, #f5f8ff, #eaefff);
  flex-shrink: 0;
  user-select: none;
  transition: all 0.2s;

  &:hover {
    border-color: #4d6bff;
    box-shadow: 0 0 0 3px rgba(77, 107, 255, 0.1);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  span {
    font-size: 12px;
    color: #8899b0;
  }
}

/* ============================ 表单通用 ============================ */
/* 在 .login-page 作用域里把 Element Plus 的背景变量从根上干掉 */
.login-page {
  --el-fill-color-blank: transparent;
  --el-fill-color-light: transparent;
  --el-bg-color: transparent;
  --el-bg-color-overlay: transparent;
}

/* 清掉 Element Plus 所有层级可能残留的输入框背景色 */
:deep(.el-input),
:deep(.el-input--default),
:deep(.el-input--large),
:deep(.el-input__wrapper),
:deep(.el-input__inner),
:deep(.el-input__prefix),
:deep(.el-input__suffix),
:deep(.el-input__count) {
  background-color: transparent !important;
  background: transparent !important;
}

:deep(.el-input__wrapper) {
  border-radius: 8px;
  box-shadow: 0 0 0 1px #e0e6f0 inset !important;
  padding: 4px 12px;
  transition: box-shadow 0.2s;

  &.is-focus {
    box-shadow: 0 0 0 1px #4d6bff inset, 0 0 0 3px rgba(77, 107, 255, 0.12) !important;
  }

  &:hover {
    box-shadow: 0 0 0 1px #c9d3e3 inset !important;
  }
}

:deep(.el-input__inner) {
  height: 38px;
  font-size: 14px;
}

/* Chrome / Safari / Edge 自动填充黄色背景：用 transition trick 拖没 */
:deep(.el-input__inner:-webkit-autofill),
:deep(.el-input__inner:-webkit-autofill:hover),
:deep(.el-input__inner:-webkit-autofill:focus),
:deep(.el-input__inner:-webkit-autofill:active) {
  -webkit-text-fill-color: #1a2b4a !important;
  caret-color: #1a2b4a;
  transition: background-color 99999s ease-out 0s !important;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
}

/* ============================ 底部版权 ============================ */
.card-foot {
  margin-top: 24px;
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
  letter-spacing: 0.5px;
}

/* ============================ 漂浮粒子 ============================ */
.particles {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;

  span {
    position: absolute;
    border-radius: 50%;
    background: #00e5ff;
    box-shadow: 0 0 6px #00e5ff, 0 0 14px rgba(0, 229, 255, 0.5);
    animation: float 7s ease-in-out infinite;
  }
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0) translateX(0);
    opacity: 0.2;
  }
  50% {
    transform: translateY(-30px) translateX(12px);
    opacity: 0.8;
  }
}

/* ============================ 响应式 ============================ */
@media (max-width: 960px) {
  .login-wrapper {
    gap: 0;
    flex-direction: column;
    justify-content: center;
  }
  .brand-side {
    flex: none;
    text-align: center;
    margin-bottom: 32px;
    padding: 0 20px;

    .brand-points {
      flex-direction: row;
      justify-content: center;
      gap: 24px;
    }
  }
  .login-card {
    flex: none;
    width: 92%;
    max-width: 420px;
  }
}
</style>
