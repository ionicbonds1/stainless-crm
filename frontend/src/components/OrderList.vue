<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'

const API_ORDERS = `${import.meta.env.VITE_API_BASE_URL}/orders`
const API_CUSTOMERS = `${import.meta.env.VITE_API_BASE_URL}/customers`
const API_PRODUCTS = `${import.meta.env.VITE_API_BASE_URL}/products`

const orders = ref([])
const loading = ref(false)
const searchKeyword = ref('')

const customers = ref([])
const products = ref([])

const dialogVisible = ref(false)
const submitLoading = ref(false)
const formRef = ref(null)

let lineUid = 0
function newLine() {
  return { uid: ++lineUid, sku: '', quantity: 1 }
}

const form = reactive({
  customerId: null,
  items: [newLine()],
  totalAmount: '',
})

const rules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  totalAmount: [
    { required: true, message: '请输入订单总金额', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        const n = Number(value)
        if (value === '' || value == null) {
          callback(new Error('请输入订单总金额'))
        } else if (!Number.isFinite(n) || n < 0) {
          callback(new Error('请输入有效的非负金额'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
}

const filteredOrders = computed(() => {
  const q = searchKeyword.value.trim().toLowerCase()
  if (!q) return orders.value
  return orders.value.filter((o) => {
    const name = (o.customer?.name ?? '').toLowerCase()
    return String(o.id).includes(q) || name.includes(q)
  })
})

function formatDateTime(value) {
  if (value == null || value === '') return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('zh-CN')
}

async function fetchOrders() {
  loading.value = true
  try {
    const { data } = await axios.get(API_ORDERS)
    orders.value = Array.isArray(data?.data) ? data.data : []
  } catch (err) {
    orders.value = []
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      '加载订单列表失败'
    ElMessage.error(msg)
  } finally {
    loading.value = false
  }
}

async function fetchCustomers() {
  try {
    const { data } = await axios.get(API_CUSTOMERS, {
      params: { page: 1, pageSize: 100 },
    })
    customers.value = Array.isArray(data?.data) ? data.data : []
  } catch (err) {
    customers.value = []
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      '加载客户列表失败'
    ElMessage.error(msg)
  }
}

async function fetchProducts() {
  try {
    const { data } = await axios.get(API_PRODUCTS)
    products.value = Array.isArray(data) ? data : []
  } catch (err) {
    products.value = []
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      '加载产品列表失败'
    ElMessage.error(msg)
  }
}

function resetCreateForm() {
  form.customerId = null
  form.items = [newLine()]
  form.totalAmount = ''
}

function openCreateDialog() {
  resetCreateForm()
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.clearValidate()
  })
}

function addItemRow() {
  form.items.push(newLine())
}

function removeItemRow(index) {
  form.items.splice(index, 1)
  if (form.items.length === 0) {
    form.items.push(newLine())
  }
}

async function submitCreateOrder() {
  const formEl = formRef.value
  if (!formEl) return

  try {
    await formEl.validate()
  } catch {
    return
  }

  const lines = form.items
    .map((row) => ({
      sku: typeof row.sku === 'string' ? row.sku.trim() : '',
      quantity: Number(row.quantity),
    }))
    .filter((row) => row.sku)

  if (lines.length === 0) {
    ElMessage.error('请至少添加一行有效商品（选择产品并填写数量）')
    return
  }

  for (let i = 0; i < lines.length; i += 1) {
    const { sku, quantity } = lines[i]
    if (!sku) {
      ElMessage.error(`第 ${i + 1} 行请选择产品`)
      return
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      ElMessage.error(`第 ${i + 1} 行购买数量必须为正整数`)
      return
    }
  }

  submitLoading.value = true
  try {
    await axios.post(API_ORDERS, {
      customerId: form.customerId,
      items: lines,
      totalAmount: Number(form.totalAmount),
    })
    ElMessage.success('订单创建成功')
    dialogVisible.value = false
    await fetchOrders()
  } catch (err) {
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      '创建订单失败'
    ElMessage.error(msg)
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  fetchOrders()
  fetchCustomers()
  fetchProducts()
})
</script>

<template>
  <div class="order-list-page">
    <h1 class="page-title">订单管理</h1>

    <div class="toolbar">
      <el-input
        v-model="searchKeyword"
        placeholder="搜索订单号或客户名称"
        clearable
        class="search-input"
      >
        <template #prefix>
          <el-icon class="search-prefix-icon">
            <Search />
          </el-icon>
        </template>
      </el-input>
      <el-button type="primary" @click="openCreateDialog">
        新建订单
      </el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="filteredOrders"
      stripe
      border
      style="width: 100%"
      empty-text="暂无订单数据"
    >
      <el-table-column prop="id" label="订单号" width="120" />
      <el-table-column label="客户名称" min-width="160">
        <template #default="{ row }">
          {{ row.customer?.name ?? '—' }}
        </template>
      </el-table-column>
      <el-table-column prop="totalAmount" label="总金额" width="140">
        <template #default="{ row }">
          {{ row.totalAmount }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="120">
        <template #default="{ row }">
          <el-tag :type="row.status === '待确认' ? 'warning' : undefined">
            {{ row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="下单时间" min-width="180">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="dialogVisible"
      title="新建订单"
      width="560px"
      destroy-on-close
      @closed="resetCreateForm"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
        label-position="right"
      >
        <el-form-item label="客户" prop="customerId">
          <el-select
            v-model="form.customerId"
            placeholder="请选择客户"
            filterable
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="c in customers"
              :key="c.id"
              :label="c.name"
              :value="c.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="商品明细" required>
          <div class="items-block">
            <div
              v-for="(row, index) in form.items"
              :key="row.uid"
              class="item-row"
            >
              <el-select
                v-model="row.sku"
                placeholder="选择产品"
                filterable
                clearable
                class="item-select"
              >
                <el-option
                  v-for="p in products"
                  :key="p.sku"
                  :label="p.name"
                  :value="p.sku"
                />
              </el-select>
              <el-input-number
                v-model="row.quantity"
                :min="1"
                :precision="0"
                controls-position="right"
                class="item-qty"
              />
              <el-button type="danger" plain @click="removeItemRow(index)">
                删除
              </el-button>
            </div>
            <el-button type="primary" link @click="addItemRow">
              + 添加一行商品
            </el-button>
          </div>
        </el-form-item>

        <el-form-item label="总金额" prop="totalAmount">
          <el-input
            v-model="form.totalAmount"
            placeholder="请输入该订单总价"
            clearable
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="submitLoading"
          @click="submitCreateOrder"
        >
          确定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.order-list-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px;
}

.page-title {
  margin: 0 0 20px;
  font-size: 22px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.search-input {
  width: 260px;
  max-width: 100%;
}

.search-prefix-icon {
  color: #909399;
}

.items-block {
  width: 100%;
}

.item-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.item-select {
  flex: 1;
  min-width: 160px;
}

.item-qty {
  width: 130px;
}
</style>
