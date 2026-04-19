<template>
  <div class="dashboard-page" v-loading="loading">
    <div class="page-header">
      <h1 class="page-title">数据看板</h1>
      <p class="page-subtitle">关键指标与库存预警一览</p>
    </div>

    <el-row :gutter="20" class="stat-row">
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card stat-card--customers" shadow="hover">
          <div class="stat-label">客户总数</div>
          <div class="stat-value">{{ formatInt(stats.totalCustomers) }}</div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card stat-card--revenue" shadow="hover">
          <div class="stat-label">累计销售额</div>
          <div class="stat-value stat-value--money">
            {{ formatCurrency(stats.totalRevenue) }}
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card stat-card--orders" shadow="hover">
          <div class="stat-label">订单总数</div>
          <div class="stat-value">{{ formatInt(totalOrders) }}</div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6">
        <el-card class="stat-card stat-card--alert" shadow="hover">
          <div class="stat-label">库存预警数</div>
          <div class="stat-value">{{ formatInt(stats.lowStockProducts.length) }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="charts-row">
      <el-col :xs="24" :lg="14">
        <el-card class="panel-card" shadow="hover">
          <template #header>
            <span class="panel-title">订单状态分布</span>
          </template>
          <div class="chart-wrap">
            <v-chart class="pie-chart" :option="pieOption" autoresize />
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="10">
        <el-card class="panel-card" shadow="hover">
          <template #header>
            <span class="panel-title">库存预警清单</span>
          </template>
          <el-table
            :data="stats.lowStockProducts"
            stripe
            border
            max-height="360"
            empty-text="暂无库存预警"
            class="alert-table"
          >
            <el-table-column prop="material" label="材质名称" min-width="100" show-overflow-tooltip />
            <el-table-column prop="sku" label="SKU" min-width="120" show-overflow-tooltip />
            <el-table-column prop="stock" label="当前库存" width="100" align="center" />
            <el-table-column label="预警线" width="100" align="center">
              <template #default="{ row }">
                <span class="alert-threshold">{{ row.alertStock }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { PieChart } from 'echarts/charts'
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'

use([CanvasRenderer, PieChart, TitleComponent, TooltipComponent, LegendComponent])

const loading = ref(false)

const stats = reactive({
  totalCustomers: 0,
  totalRevenue: 0,
  orderStatusCount: {},
  lowStockProducts: [],
})

const totalOrders = computed(() =>
  Object.values(stats.orderStatusCount).reduce((a, b) => a + Number(b || 0), 0)
)

const pieOption = computed(() => {
  const entries = Object.entries(stats.orderStatusCount)
  const data = entries.map(([name, value]) => ({ name, value: Number(value) || 0 }))

  return {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: '4%',
      top: 'middle',
    },
    color: ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399', '#9B59B6', '#1ABC9C'],
    series: [
      {
        name: '订单状态',
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['38%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: true,
          formatter: '{b}\n{d}%',
        },
        data,
      },
    ],
  }
})

function formatInt(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0'
  return new Intl.NumberFormat('zh-CN').format(Math.round(v))
}

function formatCurrency(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '¥0.00'
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v)
}

async function fetchDashboard() {
  loading.value = true
  try {
    const { data } = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/dashboard`)
    stats.totalCustomers = data.totalCustomers ?? 0
    stats.totalRevenue = data.totalRevenue ?? 0
    stats.orderStatusCount = data.orderStatusCount ?? {}
    stats.lowStockProducts = Array.isArray(data.lowStockProducts) ? data.lowStockProducts : []
  } catch (e) {
    const msg = e.response?.data?.message || e.message || '加载看板数据失败'
    ElMessage.error(msg)
  } finally {
    loading.value = false
  }
}

onMounted(fetchDashboard)
</script>

<style scoped>
.dashboard-page {
  min-height: 100%;
  padding: 8px 4px 24px;
  background: linear-gradient(160deg, #f0f4f8 0%, #e8eef5 45%, #f5f7fa 100%);
}

.page-header {
  margin-bottom: 20px;
  padding: 4px 8px 0;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
  letter-spacing: 0.02em;
}

.page-subtitle {
  margin: 6px 0 0;
  font-size: 14px;
  color: #909399;
}

.stat-row {
  margin-bottom: 8px;
}

.stat-row .el-col {
  margin-bottom: 20px;
}

.stat-card {
  border: none;
  border-radius: 12px;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-card :deep(.el-card__body) {
  padding: 22px 20px 26px;
  text-align: center;
}

.stat-label {
  font-size: 14px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.92);
  margin-bottom: 12px;
  letter-spacing: 0.04em;
}

.stat-value {
  font-size: 36px;
  font-weight: 700;
  line-height: 1.15;
  color: #fff;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  font-variant-numeric: tabular-nums;
}

.stat-value--money {
  font-size: 28px;
}

.stat-card--customers {
  background: linear-gradient(135deg, #3a7bd5 0%, #00d2ff 100%);
  box-shadow: 0 10px 28px rgba(58, 123, 213, 0.35);
}

.stat-card--revenue {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
  box-shadow: 0 10px 28px rgba(17, 153, 142, 0.35);
}

.stat-card--orders {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  box-shadow: 0 10px 28px rgba(245, 87, 108, 0.32);
}

.stat-card--alert {
  background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
  box-shadow: 0 10px 28px rgba(250, 112, 154, 0.35);
}

.stat-card--alert .stat-label {
  color: rgba(48, 49, 51, 0.85);
}

.stat-card--alert .stat-value {
  color: #303133;
  text-shadow: none;
}

.charts-row .el-col {
  margin-bottom: 20px;
}

.panel-card {
  border-radius: 12px;
  border: 1px solid #ebeef5;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.panel-card :deep(.el-card__header) {
  padding: 14px 18px;
  border-bottom: 1px solid #ebeef5;
  background: linear-gradient(180deg, #fafbfc 0%, #fff 100%);
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}

.panel-card :deep(.el-card__body) {
  padding: 16px 18px 20px;
}

.chart-wrap {
  width: 100%;
  height: 360px;
}

.pie-chart {
  width: 100%;
  height: 100%;
}

.alert-table {
  width: 100%;
}

.alert-threshold {
  color: #f56c6c;
  font-weight: 600;
}
</style>
