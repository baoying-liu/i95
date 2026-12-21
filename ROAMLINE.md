# Roamline 接入 · v1

浏览器只读。App 侧的授权、上传以及实时服务由后续版本实现。页面不接收私人项目文件。默认服务配置在 [config.json](config.json)。

## 1. 公开行程

当前使用同源 `GET ./plan.json`。在 [plan.json](plan.json) 的现有数据基础上编辑即可。推荐让 Roamline 单独导出 public plan，再交给 [publish.py](publish.py) 通过维护者本机的 GitHub CLI 发布。若 App 之后要直接发布，可由可信服务提供带认证的写接口，网页只需将 planURL 改为对应的公开 HTTPS 读接口。服务应验证写入权限，拒绝旧 revision 覆盖，原子发布整份数据。不得把写入密钥放在页面、App 包或仓库中。

| 字段 | 含义 |
|---|---|
| version / tripId | 固定为 1 / i95-2026 |
| revision | 单调增加的整数，页面仅在数字变大时替换行程 |
| updatedAt | 带时区的 ISO 8601 时间 |
| startDate / returnDate | YYYY-MM-DD，当前 v1 针对 2026 年 12 月北上行程，南下只显示返程日期 |
| timezone | America/New_York |
| stops | 时间升序的公开站点数组，含可选充电站 |
| route | 按天排序的折线数组。每一天是一组 [纬度, 经度]，日数与 stops 中不同的 d 数量相等 |

每站包含唯一且稳定的 id、日期号 d、预计时间 t（HH:mm）、城市 city、州缩写 state、中文名 cn、公开坐标 lat/lng、短说明 say、离开时间 end（可为空字符串）、主图 photo（可为空字符串）与活动 details。活动元素为 [时间文字, 名称, 可选图片代号]。ev=true 表示暂定充电站。图片代号见 [img/credits.json](img/credits.json)。新增图片时同时补充许可信息。

不要直接序列化 Trip。先选定一个方案，将住所、私人终点与每个过夜点替换为城市公共区域，删除订单信息、原始备注和预算，再经公开途经点重新计算路线。坐标轴顺序与 GeoJSON 相反。路线变动时同步更新 route，改时刻时也要更新受影响的 details。删除或跳过某一站后避免复用原 ID。页面拒收旧版本，更新失败时保留最后成功载入的计划。

## 2. 车主进度（可选）

默认 progressURL 为 null。启用时填入不含任何密钥的 HTTPS URL。页面可见时按 refreshSeconds 轮询，最短约 15 秒，默认 60 秒。当前协议支持站点级进度。网页把紫色标记放在公开站点，仅代表最近一次共享的附近区域。没有精确坐标字段。App 应在用户明确开启共享且确实接近公开站点时更新。远离站点、进入隐私区域、停止分享和行程结束时，服务应清掉进度。精确位置如有需要，应另做有权限与有效期限制的私密页面。

示例 GET 返回值（演示时间需换成真实 UTC 时间）

```json
{
  "version": 1,
  "tripId": "i95-2026",
  "revision": 1,
  "active": true,
  "stopId": "savannah",
  "updatedAt": "2026-12-25T20:00:00Z",
  "expiresAt": "2026-12-25T20:05:00Z"
}
```

关闭时返回 `{"active":false}`。revision 必须与当前行程一致。站点未知、时间超前逾 30 秒、已过期、有效期超过 15 分钟、版本不匹配或请求失败时，页面移除动态标记。请让服务端同步执行过期删除和权限控制，只保存最新状态，不把动态记录放入 Git。

若接口跨域，GET 应支持来自 `https://baoying-liu.github.io` 的无凭据访问，返回 `Content-Type: application/json` 与 `Cache-Control: no-store`。公开读接口上的所有内容都应视为全球可见。后续可将 App 的经授权更新请求与服务端读接口解耦，切勿在前端配置上传地址和凭据。
