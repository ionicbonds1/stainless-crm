<script setup>
import { ref, reactive, onMounted } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'

const API_BASE = `${import.meta.env.VITE_API_BASE_URL}/customers`

const searchName = ref('')
const loading = ref(false)
const tableData = ref([])

const dialogVisible = ref(false)
const dialogTitle = ref('新增客户')
const formRef = ref(null)
const editingId = ref(null)

const form = reactive({
  name: '',
  contact: '',
  phone: '',
  level: 'C',
})

const rules = {
  name: [{ required: true, message: '请输入企业名称', trigger: 'blur' }],
}

function levelTagType(level) {
  const map = { A: 'success', B: 'warning', C: 'danger' }
  return map[level] ?? 'info'
}

function formatDateTime(value) {
  if (value == null || value === '') return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('zh-CN')
}

async function fetchCustomers() {
  loading.value = true
  try {
    const params = { page: 1, pageSize: 100 }
    const q = searchName.value.trim()
    if (q) params.name = q

    const { data } = await axios.get(API_BASE, { params })
    tableData.value = Array.isArray(data?.data) ? data.data : []
  } catch (err) {
    tableData.value = []
    const msg =
      err?.response?.data?.message || err?.message || '加载客户列表失败'
    ElMessage.error(msg)
  } finally {
    loading.value = false
  }
}

function resetFormFields() {
  form.name = ''
  form.contact = ''
  form.phone = ''
  form.level = 'C'
  editingId.value = null
}

function openCreate() {
  dialogTitle.value = '新增客户'
  resetFormFields()
  dialogVisible.value = true
}

function openEdit(row) {
  dialogTitle.value = '编辑客户'
  editingId.value = row.id
  form.name = row.name ?? ''
  form.contact = row.contact ?? ''
  form.phone = row.phone ?? ''
  form.level = row.level && ['A', 'B', 'C'].includes(row.level) ? row.level : 'C'
  dialogVisible.value = true
}

function onDialogClosed() {
  formRef.value?.resetFields?.()
  resetFormFields()
}

async function handleSubmit() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }

  const name = form.name.trim()
  const contactTrim = form.contact.trim()
  const phoneTrim = form.phone.trim()

  const payload =
    editingId.value != null
      ? { name, contact: contactTrim, phone: phoneTrim, level: form.level }
      : {
          name,
          contact: contactTrim || undefined,
          phone: phoneTrim || undefined,
          level: form.level,
        }

  try {
    if (editingId.value != null) {
      await axios.put(`${API_BASE}/${editingId.value}`, payload)
      ElMessage.success('更新成功')
    } else {
      await axios.post(API_BASE, payload)
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    await fetchCustomers()
  } catch (err) {
    const msg =
      err?.response?.data?.message || err?.message || '保存失败'
    ElMessage.error(msg)
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确定要删除客户「${row.name}」吗？此操作不可恢复。`,
      '删除确认',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }
    )
  } catch {
    return
  }

  try {
    await axios.delete(`${API_BASE}/${row.id}`)
    ElMessage.success('删除成功')
    await fetchCustomers()
  } catch (err) {
    const msg =
      err?.response?.data?.message || err?.message || '删除失败'
    ElMessage.error(msg)
  }
}

onMounted(() => {
  fetchCustomers()
})
</script>

<template>
  <div class="customer-list-page">
    <h1 class="page-title">客户管理</h1>

    <div class="toolbar">
      <el-input
        v-model="searchName"
        placeholder="请输入客户名称"
        clearable
        class="search-input"
        @keyup.enter="fetchCustomers"
      >
        <template #prefix>
          <el-icon class="search-prefix-icon">
            <Search />
          </el-icon>
        </template>
      </el-input>
      <el-button @click="fetchCustomers">搜索</el-button>
      <el-button type="primary" @click="openCreate">新增客户</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="tableData"
      stripe
      border
      style="width: 100%"
      empty-text="暂无客户数据"
    >
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="name" label="企业名称" min-width="180" />
      <el-table-column prop="contact" label="联系人" width="120">
        <template #default="{ row }">
          {{ row.contact ?? '—' }}
        </template>
      </el-table-column>
      <el-table-column prop="phone" label="电话" width="140">
        <template #default="{ row }">
          {{ row.phone ?? '—' }}
        </template>
      </el-table-column>
      <el-table-column label="信用等级" width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="levelTagType(row.level)">
            {{ row.level ?? '—' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" min-width="180">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="handleDelete(row)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="520px"
      destroy-on-close
      @closed="onDialogClosed"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
        @submit.prevent
      >
        <el-form-item label="企业名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入企业名称" />
        </el-form-item>
        <el-form-item label="联系人" prop="contact">
          <el-input v-model="form.contact" placeholder="请输入联系人" />
        </el-form-item>
        <el-form-item label="电话" prop="phone">
          <el-input v-model="form.phone" placeholder="请输入电话" />
        </el-form-item>
        <el-form-item label="信用等级" prop="level">
          <el-select v-model="form.level" placeholder="请选择信用等级" style="width: 100%">
            <el-option label="A" value="A" />
            <el-option label="B" value="B" />
            <el-option label="C" value="C" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.customer-list-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px;
}

.page-title {
  margin: 0 0 20px;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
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
</style>
