<script setup lang="ts">
import { ref, nextTick, onBeforeUnmount, watch } from 'vue'
import { useUserStore } from '@/stores'
import { ElMessage } from 'element-plus'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
}

const userStore = useUserStore()

// 窗口状态
const visible = ref(false)
const minimized = ref(false)
const messages = ref<ChatMessage[]>([])
const input = ref('')
const loading = ref(false)
const confirmClearVisible = ref(false)

// 悬浮按钮垂直位置
const FAB_H = 56
const fabTop = ref(window.innerHeight - 24 - FAB_H)
const fabDragging = ref(false)
let fabDragMoved = false
let fabDragStartY = 0
let fabDragStartTop = 0

// 窗口位置与尺寸
const winLeft = ref(window.innerWidth - 420)
const winTop = ref(100)
const winWidth = ref(380)
const winHeight = ref(560)

// 输入区高度（textarea 部分）
const textareaHeight = ref(56)
const MIN_INPUT_H = 56
const FOOTER_H = 44 // 底部发送按钮栏高度

// 拖拽状态（窗口移动）
const dragging = ref(false)
let dragOffsetX = 0
let dragOffsetY = 0

// 窗口缩放状态
const resizing = ref(false)
let resizeDir = ''
let resizeStartX = 0
let resizeStartY = 0
let resizeStartW = 0
let resizeStartH = 0
let resizeStartLeft = 0
let resizeStartTop = 0

// 输入区拖拽状态
const inputDragging = ref(false)
let inputDragStartY = 0
let inputDragStartH = 0

// 消息列表 DOM
const msgListRef = ref<HTMLElement | null>(null)
const textareaRef = ref<HTMLTextAreaElement | null>(null)

// 输入框最大高度 = 窗口高度的 40% - footer
const maxInputH = () => Math.max(MIN_INPUT_H, Math.floor(winHeight.value * 0.4) - FOOTER_H)

function scrollToBottom() {
  nextTick(() => {
    if (msgListRef.value) {
      msgListRef.value.scrollTop = msgListRef.value.scrollHeight
    }
  })
}

function openChat() {
  // 拖拽后不触发点击
  if (fabDragMoved) {
    fabDragMoved = false
    return
  }
  visible.value = true
  minimized.value = false
}

// ===== 悬浮按钮上下拖拽 =====
function onFabDragStart(e: MouseEvent) {
  fabDragging.value = true
  fabDragMoved = false
  fabDragStartY = e.clientY
  fabDragStartTop = fabTop.value
  document.addEventListener('mousemove', onFabDragMove)
  document.addEventListener('mouseup', onFabDragEnd)
  e.preventDefault()
}

function onFabDragMove(e: MouseEvent) {
  if (!fabDragging.value) return
  const dy = e.clientY - fabDragStartY
  if (Math.abs(dy) > 3) fabDragMoved = true
  const maxTop = window.innerHeight - FAB_H
  fabTop.value = Math.max(0, Math.min(maxTop, fabDragStartTop + dy))
}

function onFabDragEnd() {
  fabDragging.value = false
  document.removeEventListener('mousemove', onFabDragMove)
  document.removeEventListener('mouseup', onFabDragEnd)
}

function toggleMinimize() {
  minimized.value = !minimized.value
}

function closeChat() {
  visible.value = false
}

function clearMessages() {
  if (messages.value.length === 0) return
  confirmClearVisible.value = true
}

function confirmClear() {
  messages.value = []
  confirmClearVisible.value = false
  ElMessage.success('已清空对话')
}

function cancelClear() {
  confirmClearVisible.value = false
}

// 拖拽逻辑
function onDragStart(e: MouseEvent) {
  if (minimized.value) return
  dragging.value = true
  dragOffsetX = e.clientX - winLeft.value
  dragOffsetY = e.clientY - winTop.value
  document.addEventListener('mousemove', onDragMove)
  document.addEventListener('mouseup', onDragEnd)
  e.preventDefault()
}

function onDragMove(e: MouseEvent) {
  if (!dragging.value) return
  let x = e.clientX - dragOffsetX
  let y = e.clientY - dragOffsetY
  // 边界限制
  x = Math.max(0, Math.min(window.innerWidth - winWidth.value, x))
  y = Math.max(0, Math.min(window.innerHeight - 60, y))
  winLeft.value = x
  winTop.value = y
}

function onDragEnd() {
  dragging.value = false
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', onDragEnd)
}

// ===== 窗口缩放 =====
function onResizeStart(e: MouseEvent, dir: string) {
  e.preventDefault()
  e.stopPropagation()
  resizing.value = true
  resizeDir = dir
  resizeStartX = e.clientX
  resizeStartY = e.clientY
  resizeStartW = winWidth.value
  resizeStartH = winHeight.value
  resizeStartLeft = winLeft.value
  resizeStartTop = winTop.value
  document.addEventListener('mousemove', onResizeMove)
  document.addEventListener('mouseup', onResizeEnd)
}

function onResizeMove(e: MouseEvent) {
  if (!resizing.value) return
  const dx = e.clientX - resizeStartX
  const dy = e.clientY - resizeStartY
  const minW = 320
  const minH = 400

  // 右边缘：右边界不超过视口右边缘
  if (resizeDir.includes('r')) {
    const maxW = window.innerWidth - resizeStartLeft
    winWidth.value = Math.min(maxW, Math.max(minW, resizeStartW + dx))
  }
  // 左边缘：左边界不小于 0，右边界保持原位
  if (resizeDir.includes('l')) {
    const maxW = resizeStartW + resizeStartLeft // 右边界不动时的最大宽度
    const newW = Math.min(maxW, Math.max(minW, resizeStartW - dx))
    const diff = resizeStartW - newW
    winWidth.value = newW
    winLeft.value = resizeStartLeft + diff
  }
  // 下边缘：下边界不超过视口下边缘
  if (resizeDir.includes('b')) {
    const maxH = window.innerHeight - resizeStartTop
    winHeight.value = Math.min(maxH, Math.max(minH, resizeStartH + dy))
  }
  // 上边缘：上边界不小于 0，下边界保持原位
  if (resizeDir.includes('t')) {
    const maxH = resizeStartH + resizeStartTop
    const newH = Math.min(maxH, Math.max(minH, resizeStartH - dy))
    const diff = resizeStartH - newH
    winHeight.value = newH
    winTop.value = resizeStartTop + diff
  }
  // 窗口变大时，如果输入框超高则收缩
  const mh = maxInputH()
  if (textareaHeight.value > mh) textareaHeight.value = mh
}

// 浏览器窗口变化时，保持 AI 窗口在视口内
function keepInViewport() {
  winLeft.value = Math.max(0, Math.min(winLeft.value, window.innerWidth - winWidth.value))
  winTop.value = Math.max(0, Math.min(winTop.value, window.innerHeight - winHeight.value))
  // 窗口尺寸不能超过视口
  winWidth.value = Math.min(winWidth.value, window.innerWidth)
  winHeight.value = Math.min(winHeight.value, window.innerHeight)
  const mh = maxInputH()
  if (textareaHeight.value > mh) textareaHeight.value = mh
  // 悬浮按钮保持在视口内
  fabTop.value = Math.max(0, Math.min(fabTop.value, window.innerHeight - FAB_H))
}

function onResizeEnd() {
  resizing.value = false
  document.removeEventListener('mousemove', onResizeMove)
  document.removeEventListener('mouseup', onResizeEnd)
}

// ===== 输入区上边框拖拽 =====
function onInputDragStart(e: MouseEvent) {
  e.preventDefault()
  inputDragging.value = true
  inputDragStartY = e.clientY
  inputDragStartH = textareaHeight.value
  document.addEventListener('mousemove', onInputDragMove)
  document.addEventListener('mouseup', onInputDragEnd)
}

function onInputDragMove(e: MouseEvent) {
  if (!inputDragging.value) return
  // 向上拖（Y 减小）→ 输入框变高
  const dy = inputDragStartY - e.clientY
  const mh = maxInputH()
  textareaHeight.value = Math.max(MIN_INPUT_H, Math.min(mh, inputDragStartH + dy))
}

function onInputDragEnd() {
  inputDragging.value = false
  document.removeEventListener('mousemove', onInputDragMove)
  document.removeEventListener('mouseup', onInputDragEnd)
}

// ===== textarea 自动增高 =====
function autoGrow() {
  const ta = textareaRef.value
  if (!ta) return
  ta.style.height = 'auto'
  const sh = ta.scrollHeight
  const mh = maxInputH()
  const contentH = Math.max(MIN_INPUT_H, Math.min(sh, mh))
  // 只增不减：内容需要更多空间时才增高，保留拖拽设置的高度
  textareaHeight.value = Math.max(textareaHeight.value, contentH)
  ta.style.height = textareaHeight.value + 'px'
}

// 获取 API 基础地址
function getApiBase() {
  return import.meta.env.VITE_API_BASE_URL || 'http://192.168.0.183:85/api'
}

// 发送消息
async function sendMessage() {
  const text = input.value.trim()
  if (!text || loading.value) return

  messages.value.push({ role: 'user', content: text })
  input.value = ''
  textareaHeight.value = MIN_INPUT_H
  scrollToBottom()

  loading.value = true
  messages.value.push({ role: 'assistant', content: '', streaming: true })
  const lastIndex = messages.value.length - 1

  // 通过 reactive 数组访问消息对象，确保触发 Vue 响应式更新
  const getAssistant = () => messages.value[lastIndex]

  try {
    const response = await fetch(`${getApiBase()}/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userStore.access_token}`,
      },
      body: JSON.stringify({
        messages: messages.value
          .filter((m) => !m.streaming)
          .map((m) => ({ role: m.role, content: m.content })),
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(errText || `HTTP ${response.status}`)
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('无法读取响应流')

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const jsonStr = trimmed.slice(5).trim()
        if (!jsonStr) continue

        try {
          const data = JSON.parse(jsonStr)
          const assistant = getAssistant()
          if (data.type === 'content') {
            assistant.content += data.content
            scrollToBottom()
          } else if (data.type === 'error') {
            assistant.content += `\n\n[错误] ${data.message}`
            assistant.streaming = false
          } else if (data.type === 'done') {
            assistant.streaming = false
          }
        } catch {
          // 忽略解析失败的行
        }
      }
    }

    getAssistant().streaming = false
  } catch (err: any) {
    const assistant = getAssistant()
    assistant.content += `\n\n[请求失败] ${err.message || '网络异常'}`
    assistant.streaming = false
    ElMessage.error('AI 请求失败')
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

// 输入内容变化时自动增高
watch(input, () => {
  nextTick(autoGrow)
})

// 浏览器窗口变化时保持 AI 窗口在视口内
window.addEventListener('resize', keepInViewport)

onBeforeUnmount(() => {
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', onDragEnd)
  document.removeEventListener('mousemove', onResizeMove)
  document.removeEventListener('mouseup', onResizeEnd)
  document.removeEventListener('mousemove', onInputDragMove)
  document.removeEventListener('mouseup', onInputDragEnd)
  document.removeEventListener('mousemove', onFabDragMove)
  document.removeEventListener('mouseup', onFabDragEnd)
  window.removeEventListener('resize', keepInViewport)
})
</script>

<template>
  <!-- 悬浮入口按钮 -->
  <div
    v-if="!visible || minimized"
    class="ai-fab"
    :class="{ 'is-minimized': minimized }"
    :style="{ top: fabTop + 'px' }"
    title="AI助手（可上下拖动）"
    @mousedown="onFabDragStart"
    @click="openChat"
  >
    <img src="/aichat.svg" class="ai-fab-icon" alt="AI助手" />
    <span v-if="minimized" class="ai-fab-text">AI 助手</span>
  </div>

  <!-- 对话窗口 -->
  <div
    v-if="visible && !minimized"
    class="ai-chat-window"
    :style="{ left: winLeft + 'px', top: winTop + 'px', width: winWidth + 'px', height: winHeight + 'px' }"
  >
    <!-- 标题栏（可拖拽） -->
    <div class="ai-chat-header" @mousedown="onDragStart">
      <div class="ai-chat-title">
        <img src="/aichat.svg" class="ai-chat-title-icon" alt="AI" />
        <span>AI 智能助手</span>
      </div>
      <div class="ai-chat-actions">
        <el-icon class="ai-icon-btn" @click.stop="clearMessages" title="清空对话">
          <Delete />
        </el-icon>
        <el-icon class="ai-icon-btn" @click.stop="toggleMinimize" title="最小化">
          <Minus />
        </el-icon>
        <el-icon class="ai-icon-btn" @click.stop="closeChat" title="关闭">
          <Close />
        </el-icon>
      </div>
    </div>

    <!-- 消息列表 -->
    <div ref="msgListRef" class="ai-chat-messages">
      <div v-if="messages.length === 0" class="ai-chat-empty">
        <img src="/aichat.svg" class="ai-empty-icon" alt="AI" />
        <p>你好！我是 ERP 智能助手</p>
        <p class="ai-hint">可以问我：当前库存有多少？本月采购金额？财务概览？</p>
      </div>
      <div
        v-for="(msg, idx) in messages"
        :key="idx"
        class="ai-msg"
        :class="msg.role"
      >
        <div class="ai-msg-bubble">
          <div class="ai-msg-content" v-if="msg.streaming && !msg.content"><span class="ai-thinking"><span class="ai-thinking-dot"></span><span class="ai-thinking-dot"></span><span class="ai-thinking-dot"></span><span class="ai-thinking-text">正在思考</span></span></div>
          <div class="ai-msg-content" v-else>{{ msg.content }}</div>
        </div>
      </div>
    </div>

    <!-- 输入区 -->
    <div class="ai-chat-input">
      <div class="ai-input-resize-handle" @mousedown="onInputDragStart" title="拖拽调整输入区高度"></div>
      <div class="ai-input-box">
        <textarea
          ref="textareaRef"
          v-model="input"
          class="ai-textarea"
          :style="{ height: textareaHeight + 'px' }"
          placeholder="输入问题，回车发送（Shift+回车换行）"
          :disabled="loading"
          @keydown="onKeydown"
        />
        <div class="ai-input-footer">
          <el-button
            type="primary"
            class="ai-send-btn"
            :loading="loading"
            :disabled="!input.trim()"
            @click="sendMessage"
          >
            发送
          </el-button>
        </div>
      </div>
    </div>

    <!-- 清空对话确认框 -->
    <div v-if="confirmClearVisible" class="ai-confirm-mask">
      <div class="ai-confirm-box">
        <div class="ai-confirm-title">清空对话</div>
        <div class="ai-confirm-text">确定要清空当前对话吗？此操作不可恢复。</div>
        <div class="ai-confirm-btns">
          <button class="ai-confirm-btn ai-confirm-cancel" @click="cancelClear">取消</button>
          <button class="ai-confirm-btn ai-confirm-ok" @click="confirmClear">确定</button>
        </div>
      </div>
    </div>

    <!-- 窗口缩放手柄 -->
    <div class="ai-resize-handle ai-resize-n" @mousedown="onResizeStart($event, 't')"></div>
    <div class="ai-resize-handle ai-resize-s" @mousedown="onResizeStart($event, 'b')"></div>
    <div class="ai-resize-handle ai-resize-e" @mousedown="onResizeStart($event, 'r')"></div>
    <div class="ai-resize-handle ai-resize-w" @mousedown="onResizeStart($event, 'l')"></div>
    <div class="ai-resize-handle ai-resize-ne" @mousedown="onResizeStart($event, 'tr')"></div>
    <div class="ai-resize-handle ai-resize-nw" @mousedown="onResizeStart($event, 'tl')"></div>
    <div class="ai-resize-handle ai-resize-se" @mousedown="onResizeStart($event, 'br')"></div>
    <div class="ai-resize-handle ai-resize-sw" @mousedown="onResizeStart($event, 'bl')"></div>
  </div>
</template>

<style lang="scss" scoped>
.ai-fab {
  position: fixed;
  right: 24px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, #409eff, #66b1ff);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
  user-select: none;
  box-shadow: 0 4px 16px rgba(64, 158, 255, 0.4);
  z-index: 2000;
  transition: transform 0.2s;

  .ai-fab-icon {
    width: 28px;
    height: 28px;
    display: block;
  }

  &:hover {
    transform: scale(1.08);
  }

  &.is-minimized {
    width: auto;
    height: 56px;
    border-radius: 28px;
    padding: 0 18px;
    gap: 8px;
  }

  .ai-fab-text {
    font-size: 14px;
    white-space: nowrap;
  }
}

.ai-chat-window {
  position: fixed;
  z-index: 2000;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.ai-chat-header {
  height: 48px;
  padding: 0 16px;
  background: linear-gradient(135deg, #409eff, #66b1ff);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: move;
  user-select: none;

  .ai-chat-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;

    .ai-chat-title-icon {
      width: 22px;
      height: 22px;
      display: block;
    }
  }

  .ai-chat-actions {
    display: flex;
    gap: 12px;

    .ai-icon-btn {
      cursor: pointer;
      font-size: 16px;
      opacity: 0.85;
      transition: opacity 0.2s;

      &:hover {
        opacity: 1;
      }
    }
  }
}

.ai-chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  background: #f5f7fa;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: #c0c4cc;
    border-radius: 3px;
  }
}

.ai-chat-empty {
  text-align: center;
  color: #909399;
  padding: 40px 20px;

  .ai-empty-icon {
    width: 48px;
    height: 48px;
    margin: 0 auto 12px;
    display: block;
    filter: invert(48%) sepia(94%) saturate(555%) hue-rotate(190deg) brightness(100%) contrast(97%);
  }

  p {
    margin: 8px 0;
    font-size: 14px;
  }
  .ai-hint {
    font-size: 12px;
    color: #c0c4cc;
  }
}

.ai-msg {
  margin-bottom: 12px;
  display: flex;

  &.user {
    justify-content: flex-end;
  }

  .ai-msg-bubble {
    max-width: 85%;
    padding: 10px 14px;
    border-radius: 10px;
    word-break: break-word;
  }

  &.user .ai-msg-bubble {
    background: #409eff;
    color: #fff;
    border-bottom-right-radius: 2px;
  }

  &.assistant .ai-msg-bubble {
    background: #fff;
    border: 1px solid #ebeef5;
    border-bottom-left-radius: 2px;
  }

  .ai-msg-content {
    margin: 0;
    font-family: inherit;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
  }

  .ai-thinking {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #909399;
    font-size: 13px;
  }

  .ai-thinking-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #409eff;
    animation: thinking-bounce 1.4s ease-in-out infinite;
  }

  .ai-thinking-dot:nth-child(1) { animation-delay: 0s; }
  .ai-thinking-dot:nth-child(2) { animation-delay: 0.2s; }
  .ai-thinking-dot:nth-child(3) { animation-delay: 0.4s; }

  .ai-thinking-text {
    margin-left: 2px;
    animation: thinking-fade 1.4s ease-in-out infinite;
  }
}

@keyframes thinking-bounce {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-6px);
    opacity: 1;
  }
}

@keyframes thinking-fade {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

.ai-chat-input {
  padding: 12px;
  border-top: 1px solid #ebeef5;

  .ai-input-resize-handle {
    height: 8px;
    cursor: ns-resize;
    margin: -12px -12px 0;
    background: transparent;
    position: relative;
    z-index: 5;
  }

  .ai-input-box {
    border: 1px solid #dcdfe6;
    border-radius: 8px;
    background: #fff;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
  }

  .ai-textarea {
    flex: none;
    resize: none;
    border: none;
    outline: none;
    padding: 8px 12px;
    font-size: 14px;
    line-height: 1.5;
    font-family: inherit;
    background: transparent;
    overflow-y: auto;

    &:disabled {
      background: #f5f7fa;
    }

    // 自定义滚动条：透明轨道、无箭头、细滑块
    &::-webkit-scrollbar {
      width: 6px;
    }
    &::-webkit-scrollbar-track {
      background: transparent;
    }
    &::-webkit-scrollbar-thumb {
      background: #c0c4cc;
      border-radius: 3px;
    }
    &::-webkit-scrollbar-thumb:hover {
      background: #909399;
    }
    &::-webkit-scrollbar-button {
      display: none;
    }
  }

  .ai-input-footer {
    display: flex;
    justify-content: flex-end;
    padding: 6px 10px;
    border-top: 1px solid #f0f2f5;
    background: #fff;
  }

  .ai-send-btn {
    height: 24px;
    padding: 0 12px;
    font-size: 12px;
  }
}

// ===== 清空对话确认框 =====
.ai-confirm-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  border-radius: 12px;
}

.ai-confirm-box {
  width: 240px;
  background: #fff;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  text-align: center;
}

.ai-confirm-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 10px;
}

.ai-confirm-text {
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
  margin-bottom: 16px;
}

.ai-confirm-btns {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.ai-confirm-btn {
  height: 28px;
  padding: 0 18px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  border: 1px solid #dcdfe6;
  background: #fff;
  color: #606266;
  transition: all 0.2s;

  &:hover {
    border-color: #c0c4cc;
    background: #f5f7fa;
  }

  &.ai-confirm-ok {
    background: #f56c6c;
    border-color: #f56c6c;
    color: #fff;

    &:hover {
      background: #f78989;
      border-color: #f78989;
    }
  }
}

// ===== 窗口缩放手柄 =====
.ai-resize-handle {
  position: absolute;
  z-index: 10;

  &.ai-resize-n { top: 0; left: 8px; right: 8px; height: 5px; cursor: ns-resize; }
  &.ai-resize-s { bottom: 0; left: 8px; right: 8px; height: 5px; cursor: ns-resize; }
  &.ai-resize-e { right: 0; top: 8px; bottom: 8px; width: 5px; cursor: ew-resize; }
  &.ai-resize-w { left: 0; top: 8px; bottom: 8px; width: 5px; cursor: ew-resize; }
  &.ai-resize-ne { top: 0; right: 0; width: 10px; height: 10px; cursor: nesw-resize; }
  &.ai-resize-nw { top: 0; left: 0; width: 10px; height: 10px; cursor: nwse-resize; }
  &.ai-resize-se { bottom: 0; right: 0; width: 10px; height: 10px; cursor: nwse-resize; }
  &.ai-resize-sw { bottom: 0; left: 0; width: 10px; height: 10px; cursor: nesw-resize; }
}
</style>
