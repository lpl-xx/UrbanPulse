# 遥知脉象 UrbanPulse

UrbanPulse 是面向广州的人居环境体检与空间探索工作台。它把城市地图、街段指标、步行分析和知乎社区讨论放进同一条探索流程，让使用者能找到线索、回到地图核对地点并安排实地观察。

[打开公网 Demo](https://geohealthmap.site/UrbanPulse/) · [体验越秀区知乎讨论](https://geohealthmap.site/UrbanPulse/zhihu?district=越秀区)

## 推荐体验

1. 在城市体检总览选择越秀区，进入「查看越秀区的知乎讨论」。
2. 点击「越秀区 散步 骑楼 树荫」，查看摘要并按需打开知乎原文。
3. 点击「查看越秀区绿视率」，在同区地图中点选街段，核对评分和数据完整度。还可继续查看步行生活圈、路线对比或建筑三维。

地区通过路由参数在页面间传递。知乎提供有出处的社区经验，空间指标和计算结果由业务服务提供。具体街段、原文与现场情况由使用者核对。

## 前端结构

| 位置 | 内容 |
| --- | --- |
| `apps/web/src/pages` | 城市体检总览、空间地图、知乎讨论、专项分析和成果页面 |
| `apps/web/src/components/map` | Leaflet 地图、图层、选点、空间范围与结果定位 |
| `apps/web/src/components/ZhihuDiscussions.vue` | 知乎关键词检索、查询状态与原文展示 |
| `apps/web/src/services` | 业务接口调用、任务与区域上下文 |
| `apps/web/src/router` | 导航与行政区参数 |
| `apps/web/vite.config.ts` | 构建路径与本地开发代理 |

前端使用 Vue 3、TypeScript、Vite、Leaflet 和 Ant Design Vue。

## 本地开发

使用 Node.js 22.12+ 和 npm。在仓库根目录执行：

```bash
cd apps/web
npm ci
npm run dev
```

打开 [本地前端](http://127.0.0.1:5173/apps/web/)。开发代理默认连接本机业务服务 `http://127.0.0.1:8787`，可通过环境变量 `VITE_API_PROXY` 指定已有业务服务。服务端数据、空间计算和知乎检索的完整体验请使用上方公网 Demo。

```bash
npm run build
```

构建结果写入 `apps/web/dist`。可通过 `VITE_PUBLIC_BASE` 设置静态站点的子路径，通过 `VITE_BUSINESS_API` 设置业务接口前缀。

此仓库公开参赛前端与项目说明。空间数据库、原始地理数据、服务端代码、部署配置以及接口凭证由项目方管理。
