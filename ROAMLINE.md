# Roamline 公开同步 v1

[地图](https://baoying-liu.github.io/i95/) 保持原址。其他行程用同一页面的 `?trip=<tripId>`。域名和时效见 [config.json](config.json)。apiBase 下的路径为 `/{tripId}/{资源}`。前台每 60 秒读取一次 bundle，避免单次页面刷新混用多个版本。取消发布后立即清屏，不回退到仓库副本。移除 apiBase 可对原行程使用独立的 planURL、progressURL、etaURL。

|资源|GET 响应|
|---|---|
|plan|[原版示例](plan.json)。version、tripId、revision、updatedAt、startDate、returnDate、timezone、stops、route。修改公开内容才递增 revision。按计划当地日期和时间排序，d 为当地日号，t 为 HH:mm。每个站点有唯一 id，每天一组公开 [纬度,经度] 折线。|
|progress|关闭或过期时仅含 active=false。启用时有 version=1、tripId、revision、active=true、updatedAt、expiresAt 和 stopId 或 mode=blur、lat、lng。|
|eta|同一快照头，另含完整剩余 arrivals 数组，每项有 stopId 和带时区的 eta。空快照或关闭时用计划。|
|history|phase 为 planned、travel、overnight 或 finished。可选 nextDeparture。授权记录 records 包含 stopId 及 arrived、departed 或 skipped。|
|bundle|plan、eta、progress、history 的一致视图。|

动态时间为 ISO 8601，必须含时区。客户端拒收其他版本、重复站点、未来超过 30 秒的快照、超出 48 小时的 ETA 偏差或超过 25 分钟的有效期。15 分钟提示延迟，失效移除位置和 ETA。网站不会按计划时间推算车主位置。位置、ETA 和公开计划可独立启停。行程暂停时可保留已授权的真实记录。

发布端使用鉴权 PUT 和 DELETE，按服务器序号条件写入，冲突须核对。新计划替换时清空旧动态，手机使用 sync 原子提交同版本快照。页面无需写权限。私密位置仅在临时授权有效时通过独立接口读取，访问授权从网址片段获取后移除，公开按钮不会复制该授权。请勿转发私密链接。地图和服务提供方仍可能记录网络元数据。

前端测试运行 `node --test tests/*.cjs`。禁止在正式接口写入测试数据。

## 多交通方式与跨月日期

向后兼容 v1。新站点可带 date（当地 YYYY-MM-DD）和 transport（入站方式）。d 仍是实际日号。缺少 date 的早期计划延用出发月份。分日、星期、跨年 ETA 和完成进度以完整日期为准。事件集可带 modes 表示出现过的交通方式。列表显示方式名称，公开地图仅连接授权的公开点，不显示真实路网或换乘坐标。

支持 drive、walk、train、subway、bus、taxi、ferry、bicycle、flight、other。独立的 progress 和 eta 快照可带当前 transport。位置的 mode 仍只表示授权精度，不变更已有位置开关、15/25 分钟时效或每分钟刷新策略。服务端拒绝预订、电话、实际支付、停车点坐标、私人地址和备注字段。
