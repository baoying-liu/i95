# 南佛州 → 华盛顿 DC

[打开地图](https://baoying-liu.github.io/i95/) · [公开行程 JSON](https://roamline-i95.codex-sync-19521cce.workers.dev/api/trips/i95-2026/plan) · [Roamline 对接说明](ROAMLINE.md)

本页展示 2026 年 12 月的北上计划。沿途站点按美东时间排序，点击站点看游玩安排和照片。充电站默认收起，搜索时会一并查找。1 月 2 日的南下行程尚未安排具体站点。

- 访客按「我的位置」后，浏览器仅请求一次定位。蓝点、最近站点和到路线的直线距离在本机计算，位置不写入分享链接。无法授权时可用「地图选点」。
- [实时预计到达时间（ETA）](ROAMLINE.md) 可独立于位置共享更新。收到有效预测的站点显示新时间与早晚差，过期则显示计划。更新超过 15 分钟提示可能延迟，25 分钟后失效。
- 车主进度由独立接口提供。页面不会根据时间推断车主的位置。
- 高倍缩放会向 OpenStreetMap 请求视野范围内的地图瓦片。网站托管与地图服务可能记录请求 IP 等网络信息。没有访客位置收集接口、统计脚本或广告。
- 计划按公开停靠点重绘，私人起终点、住宿及其连接路段已替换为城市级示意。时间和充电位置可能调整，请先确认集合地点。

## 更新行程

GitHub Pages 托管前端。Roamline 通过 HTTPS 更新公开数据。访客每 60 秒检查一次，回到页面或点击「检查行程更新」也可刷新。只在手机预览并确认后发布。新版不再通过提交文件更新计划。仓库中的 plan.json 和 eta.json 仅用于兼容和离线测试，历史公开副本仍可访问。

可用 `python3 publish.py 文件名` 离线检查旧版美东行程结构。公开前仍需检查所有文字、坐标及连接路线。不要将原始项目、私人照片、位置轨迹或凭据提交到仓库。

## 运行和来源

在仓库根目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，访问 http://localhost:8000/ 。定位需要 HTTPS 或 localhost。本地调试请将 config.json 中 apiBase 指向本地服务，生产接口仅允许正式站点跨域读取。

[Leaflet 1.9.4](lib/LICENSE) · [Natural Earth](https://www.naturalearthdata.com/) · [OpenStreetMap 贡献者，ODbL](https://www.openstreetmap.org/copyright) · [OSRM](https://project-osrm.org/)。景点参考照片来自 Wikimedia Commons，按原比例缩放，在页面中裁切显示。各作者、原图与许可见 [credits.json](img/credits.json) 及站点详情。

维护者可在配对 Mac 上用 `python3 publish.py 文件名 --publish` 提交经过复核的 i95 原版格式。请先下载当前公开版本，保留 revision。此操作会清除旧动态和到站记录。行程中请使用手机原子同步。
