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
    {
      min: 6,
      message: '密码至少 6 位',
      trigger: 'blur'
    }
  ]
}
const formRef = ref()
const loading = ref(false)
const needCaptcha = ref(false)
const captchaImage = ref('')
const captchaId = ref('')
const captchaLoading = ref(false)
const lockTip = ref('')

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
        ? {
            captcha_id: captchaId.value,
            captcha_code: form.captcha_code
          }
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
  <div class="login-container">
    <div class="login-box">
      <div class="login-title">ERP 管理系统</div>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        size="large"
        label-position="top"
        @submit.prevent="handleSubmit"
      >
        <el-form-item prop="username">
          <el-input v-model="form.username" placeholder="请输入账号">
            <template #prefix>
              <el-icon><UserFilled /></el-icon>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="请输入密码"
          >
            <template #prefix>
              <el-icon><Lock /></el-icon>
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
                  <el-icon><Lock /></el-icon>
                </template>
              </el-input>
              <div
                class="captcha-img"
                :class="{ loading: captchaLoading }"
                @click="fetchCaptcha"
                title="点击刷新验证码"
              >
                <img v-if="captchaImage" :src="captchaImage" alt="验证码" />
                <span v-else>{{
                  captchaLoading ? '加载中...' : '点击获取'
                }}</span>
              </div>
            </div>
          </div>
        </el-form-item>
        <el-button
          type="primary"
          :loading="loading"
          class="login-btn"
          @click="handleSubmit"
        >
          登录
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.login-container {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
}
.login-box {
  width: 420px;
  padding: 40px 36px;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
}
.login-title {
  text-align: center;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 28px;
}
.login-btn {
  width: 100%;
  margin-top: 10px;
}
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
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #fafafc;
  flex-shrink: 0;
  user-select: none;
  transition: border-color 0.2s;
  &:hover {
    border-color: #409eff;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  span {
    font-size: 12px;
    color: #909399;
  }
  &.loading span {
    color: #409eff;
  }
}
</style>
