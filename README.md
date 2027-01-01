# ToolBox

自用 Shadowrocket 配置、分流规则与去广告模块合集（面向中国大陆 4G/5G + Wi-Fi 与 iOS 后台低内存长期运行场景优化）。

## 配置文件（Configuration）

- **IPv4 主力配置**：[MyConfig.ini](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Configuration/MyConfig.ini) — 零 DNS 泄露、拦截 HttpDNS / QUIC / DoT / DoQ、原生 `DOMAIN-SET` 哈希匹配控内存
- **IPv6 备用配置**：[MyConfig&ipv6.ini](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Configuration/MyConfig%26ipv6.ini) — 与 `MyConfig.ini` 同步架构与防泄露参数，额外启用 IPv6 代理并补齐 IPv6 本地排除路由

## 自维护规则（Rules）

1. 直连网络：[DirectDomain.list](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Rules/DirectDomain.list) — 精简自维护直连域名（仅保留未被 `Loyalsoldier/direct.txt` / `.cn` / `Lan.list` 覆盖或防上方规则误截流的域名，如 DigiCert OCSP 与 `im.qcloud.com`）
2. 代理变换网络：[ProxyChange.list](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Rules/ProxyChange.list) — 高优先级强制走代理模板（当前为空已在主配置中默认注释，需临时拉回代理时添加域名并取消配置注释即可）
3. 全局拦截网络：[RejectDomain.list](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Rules/RejectDomain.list) — 稳妥低误杀自维护广告与遥测拦截（补齐 AWAvenue 盲区，拦截误走代理的遥测域）
4. HttpDNS 拦截：[HttpDNS.list](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Rules/HttpDNS.list) — 拦截主流 App 的 HttpDNS 域名与 IP，防止绕过分流与模块 MITM
5. Meta 全家桶：[Meta.list](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Rules/Meta.list) — 精简自维护 Meta 生态分流（Muse / Meta AI / Facebook / Messenger / Instagram / Threads / WhatsApp / Oculus + 官方 AS32934 IPv4/IPv6）

## 模块列表（Modules）

> 所有自维护带 `[Script]` 模块均已配置合理的 `max-size` 与 `timeout` 内存/超时上限，防止 iOS VPN 扩展因大响应体缓存触发 OOM 闪退。

1. YouTube：[YouTube.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/YouTube.module) — 高性能去广告、画中画与锁屏后台播放（原生 `[Map Local]` 逼退 Onesie 首次贴片与赞助商广告、修复隐形 debug 参数）
2. 支付宝小程序：[alipayAdBlock.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/alipayAdBlock.module) — 拦截支付宝小程序广告（需清缓存生效）
3. 百度云：[baiducloud.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/baiducloud.module) — 解锁视频倍速播放
4. 班级小管家：[banjixiaoguanjia.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/banjixiaoguanjia.module) — 去除开屏与第三方聚合广告 SDK
5. 掌上生活：[cmbcc.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/cmbcc.module) — 去除开屏与信息流广告
6. 滴滴出行：[didi.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/didi.module) — 去除开屏与页面广告
7. 浩辰CAD看图王：[DWG-FastView.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/DWG-FastView.module) — 去除开屏广告、视频广告与横幅广告
8. 番茄小说：[fanqie.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/fanqie.module) — 去除开屏与阅读页广告、拦截短剧视频流与日志上报，番茄业务直连
9. 富途牛牛：[futunn.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/futunn.module) — 去除开屏与信息流广告
10. 闲鱼：[goofish.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/goofish.module) — 去除开屏与信息流广告
11. 京东：[jd.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/jd.module) — 去除开屏、弹窗与首页信息流广告（已剔除高误杀域名并限制脚本内存上限）
12. 美团：[meituan.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/meituan.module) — 去除开屏与页面广告（已放行 Horn 动态配置、团购推荐、优惠券卡片及布局域以防误杀美团/大众点评优惠与套餐）
13. 拼多多：[pdd.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/pdd.module) — 去除开屏与弹窗广告
14. 淘宝：[taobao.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/taobao.module) — 去除开屏与信息流广告
15. 云闪付：[unionpay.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/unionpay.module) — 去除开屏与弹窗广告
16. 微信小程序：[wechatAdBlock.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/wechatAdBlock.module) — 精简重构版：微信官方底层 + 餐饮/快递/出行/商超高频小程序去广告（已剔除金融类 MITM、修复冲突与误杀）
17. 小红书：[xiaohongshu.module](https://raw.githubusercontent.com/gireithub/ToolBox/refs/heads/main/Modules/xiaohongshu.module) — 去除开屏与信息流广告

## 仓库校验（Pre-commit Hook）

```bash
# 手动对全仓配置、规则与模块执行静态防退化检查
python3 .githooks/pre-commit --lint
```

# 重要声明

- 禁止在中国大陆的任何平台传播此项目！
- 禁止将本项目中的任何内容用于违法活动或用于盈利目的！
- 本项目仅供学习交流及测试，使用本项目中的内容所造成的一切后果，均由使用者承担！
