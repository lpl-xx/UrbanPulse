<script setup lang="ts">
import { ConfigProvider, theme } from 'ant-design-vue'
import enUS from 'ant-design-vue/es/locale/en_US'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import {locale} from './i18n'
import InteractionFeedback from './components/InteractionFeedback.vue'
const designTheme = { algorithm: theme.darkAlgorithm, token: {
  colorPrimary:'#E7A17F',colorSuccess:'#9FC9AE',colorWarning:'#E8BD80',colorInfo:'#E7A17F',colorError:'#E39B96',
  colorText:'#F3EADF',colorTextSecondary:'#BCAB9A',colorBorder:'#4E4035',colorBgContainer:'#29241F',colorBgLayout:'#1C1916',colorBgElevated:'#3B3128',
  borderRadius:10,borderRadiusLG:22,controlHeight:38,controlHeightLG:44,
  fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
} }
</script>
<template><ConfigProvider :theme="designTheme" :locale="locale==='en'?enUS:zhCN"><router-view /><InteractionFeedback/></ConfigProvider></template>
