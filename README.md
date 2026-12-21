# 南佛州 → 华盛顿 DC

[打开地图](https://baoying-liu.github.io/i95/) · [公开行程 JSON](plan.json) · [Roamline 对接说明](ROAMLINE.md)

本页展示 2026 年 12 月的北上计划。沿途站点按美东时间排序，点击站点看游玩安排和照片。充电站默认收起，搜索时会一并查找。1 月 2 日的南下行程尚未安排具体站点。

- 访客按「我的位置」后，浏览器仅请求一次定位。蓝点、最近站点和到路线的直线距离在本机计算，位置不写入分享链接。无法授权时可用「地图选点」。
- [实时预计到达时间（ETA）](ROAMLINE.md) 可独立于位置共享更新。收到有效预测的站点显示新时间与早晚差，过期则显示计划。默认 eta.json 处于关闭状态，等待 Roamline 接入。
- 车主进度由独立接口提供。当前配置关闭共享，页面不会根据时间推断车主的位置。
- 高倍缩放会向 OpenStreetMap 请求视野范围内的地图瓦片。网站托管与地图服务可能记录请求 IP 等网络信息。没有访客位置收集接口、统计脚本或广告。
- 计划按公开停靠点重绘，私人起终点、住宿及其连接路段已替换为城市级示意。时间和充电位置可能调整，请先确认集合地点。

## 更新行程

仓库默认使用 GitHub Pages 从 main 根目录部署。更新只需替换 [plan.json](plan.json)，保留同一个网址。页面打开时约每分钟检查，后台切回前台也会检查。另有底部「检查行程更新」。GitHub 部署和缓存可能带来延迟。

建议将新版先保存在仓库外。下列命令适用于已配置仓库写入权限的维护者，需要 Python 3.10+ 和已登录的 GitHub CLI。

```sh
gh api repos/baoying-liu/i95/contents/plan.json -H 'Accept: application/vnd.github.raw+json' > ../next.local.json
# 编辑这份公开副本，保持 revision 不变。修改时间时同步更新 details 和 end。
python3 publish.py ../next.local.json
# 人工复核公开内容后发布
python3 publish.py ../next.local.json --publish
```

检查模式不会上传。发布模式只写 plan.json，自动递增 revision 并设置 updatedAt，基于旧文件 SHA 防止并发覆盖。脚本能检查结构与部分敏感字样，无法判断任意坐标是否属于私人住所。请人工核对所有文字、站点和轨迹。切勿提交原始行程、凭据、精确住址或实时 GPS 记录。公开 Git 历史会保留旧版本。

## 运行和来源

在仓库根目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，访问 http://localhost:8000/ 。定位需要 HTTPS 或 localhost。

[Leaflet 1.9.4](lib/LICENSE) · [Natural Earth](https://www.naturalearthdata.com/) · [OpenStreetMap 贡献者，ODbL](https://www.openstreetmap.org/copyright) · [OSRM](https://project-osrm.org/)。景点参考照片来自 Wikimedia Commons，按原比例缩放，在页面中裁切显示。各作者、原图与许可见 [credits.json](img/credits.json) 及站点详情。
