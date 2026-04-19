import { createRouter, createWebHistory } from 'vue-router'
import OrderList from '../components/OrderList.vue'
import Dashboard from '../views/Dashboard.vue'
import CustomerList from '../views/CustomerList.vue'

const routes = [
  { path: '/', redirect: '/orders' },
  { path: '/dashboard', name: 'dashboard', component: Dashboard },
  { path: '/customers', name: 'customers', component: CustomerList },
  { path: '/orders', name: 'orders', component: OrderList },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
