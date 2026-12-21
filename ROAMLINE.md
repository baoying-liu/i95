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

## 3. 实时预计到达时间（ETA v1）

**无需开启车主位置共享。** ETA 和站点进度是两个独立的公开读接口。保持 `progressURL: null` 也能显示预计时间。访客无需同意定位即可看到 ETA。

### 接入流程

1. Roamline 根据行程进度、实际离站时间、余下车程、游玩和充电时长重新计算未来各站的到达时间。沿途充电站也可以有独立预测。由 App 决定何时发布，不要由网页将首站延误简单地加到所有站。
2. 对照线上 [plan.json](plan.json) 的 `tripId`、`revision` 和各站 `id`，构造一份只含以下字段的完整快照。建议经认证将它发送到维护者自己的服务。服务验证发送者、行程版本、时间和公开站点白名单，过期自动删除，只保留最新一份。快照无需车主经纬度、设备 ID、原始项目或车况。公开的 ETA 也可能间接透露行程进度。
3. 提供 HTTPS GET 读接口，将 [config.json](config.json) 中的 `etaURL` 换为该地址。跨域与缓存设置同第 2 节。默认 [eta.json](eta.json) 返回关闭状态，`etaURL: null` 也可完全停止请求。GitHub Pages 仅承载前端和静态占位文件，请勿每分钟提交到 Git。网站没有开放匿名上传。
4. 前台按 `refreshSeconds` 检查（默认 60 秒，最低 15 秒）。点击「行程动态」或「到站更新」里的「检查更新」可立即拉取。服务可以每分钟更新一次，推荐快照有效期 3–5 分钟。关闭时返回 `{"active":false}`。

### GET 响应示例

以下为示例时刻。测试时要把 updatedAt 和 expiresAt 换成当前的有效时间，revision 取公开计划的当前值。

```json
{
  "version": 1,
  "tripId": "i95-2026",
  "revision": 1,
  "active": true,
  "updatedAt": "2026-12-25T14:20:00Z",
  "expiresAt": "2026-12-25T14:25:00Z",
  "arrivals": [
    { "stopId": "jacksonville-charge", "eta": "2026-12-25T15:15:00Z" },
    { "stopId": "savannah", "eta": "2026-12-25T15:08:00-05:00" },
    { "stopId": "richmond", "eta": "2026-12-27T10:50:00-05:00" },
    { "stopId": "washington", "eta": "2026-12-28T05:12:00Z" }
  ]
}
```

- `eta` 为带秒和时区的绝对时间（ISO 8601，Z 或 ±HH:mm）。Swift 可用 JSONEncoder 的 iso8601 日期策略。页面统一换算成美东时间，精确到分，跨日显示新日期，列表仍按计划日归组。时间差使用站点的原始计划到达时间。活动时刻和离站时间仍属计划。
- 每次用整份 arrivals 替换此前的预测。只需包括仍有预测的站点，遗漏的站点显示计划。已经通过的站点请从下次快照移除。若停靠本身取消或新增，先改公开计划并递增 revision，再发布匹配的预测。
- updatedAt 最多可领先当前时间 30 秒，有效期必须大于 0 且不超过 15 分钟。过期、读取失败、行程不匹配、未知或重复 ID、时间格式错误或偏差超过 48 小时会让页面回到计划。收到乱序旧快照时，仍有效的新快照不会被覆盖。
- 本地检查可运行 `node --test tests/eta.test.cjs`。使用测试服务器时可以在仓库外准备快照，切勿把测试预测发布到正式网址。
