<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const activeMenu = computed(() => route.path)
</script>

<template>
  <el-container class="layout-root">
    <el-aside width="220px" class="layout-aside">
      <el-menu
        :key="activeMenu"
        :default-active="activeMenu"
        router
        class="layout-menu"
        background-color="#1d1e1f"
        text-color="#cfd3dc"
        active-text-color="#66b1ff"
      >
        <el-menu-item index="/dashboard">
          <span>首页看板</span>
        </el-menu-item>
        <el-menu-item index="/customers">
          <span>客户管理</span>
        </el-menu-item>
        <el-menu-item index="/orders">
          <span>订单管理</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container class="layout-right">
      <el-header class="layout-header">
        <span class="layout-title">不锈钢制品 CRM 管理系统</span>
        <div class="layout-header-right">
          <el-avatar
            :size="36"
            src="https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png"
          />
        </div>
      </el-header>
      <el-main class="layout-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout-root {
  height: 100vh;
}

.layout-aside {
  overflow: hidden;
  background-color: #1d1e1f;
}

.layout-menu {
  border-right: none;
  height: 100%;
}

.layout-right {
  flex-direction: column;
  min-width: 0;
}

.layout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background-color: #fff;
  border-bottom: 1px solid #e4e7ed;
}

.layout-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.layout-header-right {
  display: flex;
  align-items: center;
}

.layout-main {
  background-color: #f5f7fa;
  padding: 16px;
  box-sizing: border-box;
}
</style>
