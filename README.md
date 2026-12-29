# pet-store-miniapp

PetBell 宠物门店小程序（T2.2 脚手架）：**顾客端 + 商家端同仓库多 app 配置**，共享组件与请求层（TechDesign 3）。

## 技术栈

uni-app（Vue3 + TS + Vite）· wot-design-uni · Node 22（本机已验证 v22.15.0）

> 前端为 Node 工具链，与后端 JDK 版本无编译依赖；"适配后端"体现在请求层严格对齐
> Spring Boot 3 / JDK 21 后端的接口契约（TechDesign 6）。

## 快速开始

```powershell
npm install --registry=https://registry.npmmirror.com

# 顾客端 H5（开发联调，代理到后端 :8080）
npm run dev:customer            # http://localhost:5173

# 商家端 H5
npm run dev:merchant            # http://localhost:5174

# 微信小程序（产物导入微信开发者工具，勾选「不校验合法域名」）
npm run dev:mp-weixin:customer  # dist/dev/mp-weixin
npm run build:mp-weixin:merchant
```

后端需先启动（`pet-store-backend`，JDK 21 + Maven 3.9.6）；未导入数据库时首页显示
「后端已连接 + 服务暂无数据」，属预期。

## 目录结构

```
├── app-config/{customer,merchant}/   # 两端 pages.json + manifest.json（多 app 配置）
├── scripts/switch-app.mjs            # 切换端：覆盖 src 配置并生成 src/config/side.ts
├── .env.development / .env.production# 环境切换：VITE_API_BASE_URL / VITE_APP_ID
└── src/
    ├── config/env.ts                 # 环境聚合（H5 dev 走代理，小程序直连）
    ├── utils/request.ts              # 统一请求层（核心）
    ├── utils/auth.ts                 # 双端 token 隔离 + 顾客端静默登录
    ├── utils/format.ts               # 金额分→元（G-1）、手机号脱敏（G-8）
    ├── types/api.ts                  # R/PageResult/错误码（对齐后端 common.api）
    ├── api/{customer,merchant}.ts    # 接口定义
    └── pages/
        ├── customer/{home,service,appointment,my}/
        └── merchant/{login,workbench}/
```

## 请求层契约（对齐后端 TechDesign 6）

| 项 | 实现 |
|----|------|
| 统一响应 | `{code,msg,data}`：code=0 返回 data，否则抛 `BizError` 并 toast |
| 租户路由 | 每请求携带 `X-App-Id`（值来自 `VITE_APP_ID`，对应后端 mini_app_config） |
| 鉴权 | `Authorization: Bearer`；10002 时顾客端静默重登重试一次，商家端跳登录页 |
| 双端隔离 | token 分键存储 `petbell:token:{side}`，对应后端双 JWT 密钥 |
| 分页 | `PageResult{list,total}` 类型已备 |
| 金额/时间 | 接口传分、`yyyy-MM-dd HH:mm:ss`（G-1/G-5），展示用 `fenToYuan` |

## 环境切换

- **dev/prod**：Vite 自动按 `.env.development` / `.env.production` 注入；H5 dev 走
  manifest 的 devServer 代理避免跨域，小程序/生产直连 `VITE_API_BASE_URL`。
- **顾客/商家端**：`npm run switch:customer|merchant`（dev/build 脚本已自动前置切换）。
- 新门店接入：改 `VITE_APP_ID` + manifest 的 `mp-weixin.appid`，后端 mini_app_config 加一条映射。

## 验收记录（T2.2：页面骨架可跑通后端）

- `build:mp-weixin:customer` / `build:mp-weixin:merchant` 均编译成功
- H5 实测（浏览器）：首页绿色「后端状态：已连接（/health UP）」，`/health` 经代理 200；
  服务列表接口返回统一错误响应（数据库未导入时 code=10000），页面优雅降级「暂无数据」；
  tabBar 首页/服务/我的 路由正常
- 商家登录页已对接 `POST /api/merchant/auth/login`（演示账号 13800008888/admin123，需导入 seed.sql）

## 验收记录（T2.7：顾客登录与隐私弹窗，C-101~C-104）

- 静默登录：App 启动即登录；H5/dev 用本地持久化 mock code（后端 dev mock-enabled 派生稳定 openid，同设备二次进入识别老用户）
- 隐私弹窗：首启弹《隐私保护指引》（components/privacy-popup）；不同意仅可浏览，预约入口 ensurePrivacyAgreed 引导；同意后服务端留痕（幂等）；协议全文页 pages/customer/privacy 可从「我的-关于」随时查看
- 我的页：昵称/头像编辑（mp 端 chooseAvatar）；手机号绑定（mp 端 getPhoneNumber 授权组件，拒绝不报错；H5 演示手动输入走后端 mock）
- 验收：后端 CustomerAuthTest 8/8；H5 浏览器端到端 11/11（首启弹窗/拒绝仅浏览/同意后放行/改昵称/绑手机号/关于页/刷新后老用户识别），控制台 0 error

## 验收记录（T2.8：宠物档案 CRUD，C-401~C-403）

- 页面：pages/customer/pet/index（列表，≥10 只新建置灰）、edit（建档/编辑，体型实时建议+手动修正、生日/绝育/性格备注）、detail（档案+疫苗驱虫记录+软删）；入口：首页四宫格/我的页「我的宠物」
- 健康记录：疫苗/内驱/外驱，按到期日排序（空值在后），照片≤3 张（演示存 URL，上传/过检待 T2.12），商家代录标记
- 雪花 ID 精度修复：后端 Long 统一序列化为字符串（JacksonConfig），前端 ID 类型改 string 透传，金额 fenToYuan 兼容字符串
- 页面注册真源在 app-config/customer/pages.json（build 时 switch-app 会覆盖 src/pages.json，勿只改 src）
- 验收：后端 PetCrudTest 10/10（全量 39/39）；type-check 0 错；mp-weixin 构建成功；H5 浏览器端到端 10/10（建档 M/详情/改体重联动 L+绝育+备注/疫苗记录/排序/删记录/软删空态/我的页入口），控制台 0 error

## 验收记录（T2.9：服务价目，C-301~C-302）

- 服务页 pages/customer/service/index：分类 tab（全部/洗护/美容，仅启用分类），卡片展图/时长/起步价，onShow 回页刷新（商家改价/上下架即时可见）
- 详情页 pages/customer/service/detail：图文介绍 + S/M/L/XL 四档价目表；未配置档「到店询价」置灰不可选；默认选中首个已配置档；「立即预约」经 ensurePrivacyAgreed 后携 serviceItemId/sizeType 跳预约页（T3.4 接单）；首页服务卡片同步可点进详情
- API：customerApi.serviceCategories / serviceList(categoryId?) / serviceDetail(id)，ID 与金额均 string 透传（fenToYuan 换算）
- 验收：后端 ServiceCatalogTest 9/9（全量 48/48，含改价新单生效/历史快照不变）；type-check 0 错；mp-weixin 构建成功；H5 浏览器端到端 6/6（分类筛选/详情价目/到店询价不可选/预约跳转/首页入口），控制台 0 error；后台 :5175 服务价目页 9/9（分类增改停用/在售拒停用提示/体型价改价/上下架）

## 验收记录（T2.10：门店配置 + C 端首页，C-201~C-203）

- 首页重写：顶部门店栏（logo/店名/营业中·已打烊徽标/今日营业时间/电话一键拨打/地址导航）+ 公告条（启用且有内容才显示）+ Banner swiper（无配置时渐变占位；SERVICE 跳服务详情）+ 四宫格/服务列表；onShow 回页刷新，商家改动即时可见
- API：customerApi.storeHome（匿名）；后台 :5175「门店管理→门店信息」5 tab 配置页（信息/开关/文案协议/Banner/公告）
- 验收：后端 StoreConfigTest 9/9；浏览器端到端：后台改店名+开公告→H5 刷新即时反映→恢复后公告消失（即时生效口径达成）

## 验收记录（T2.11：消息中心/注销，C-706/C-707）

- 消息页 pages/customer/message/index：未读红点+分类标签+全部已读；「我的」页菜单未读角标（>99 显示 99+），阅读后角标联动消失
- 注销页 pages/customer/deactivate/index：注销须知；申请二次确认→冷静期截止展示+撤销入口；阻断原因（预约/卡余额/寄养）常驻展示在按钮下方（BizError 取 `.message`）
- 验收：后端 MessageDeactivateTest 9/9（含阻断/匿名化/登录兜底）；浏览器端到端：申请→受理+截止 2026-12-23→角标 1→阅读清零→撤销恢复 NORMAL 全链路通过

## 验收记录（T2.12：内容安全，G-12）

- 昵称/宠物名/性格备注同步送检（后端接入，前端无感）：违规时请求层 toast「内容含违规信息」且编辑弹层保留供修改；图片（头像/宠物头像/疫苗照）异步送检，REJECT 时站内信通知
- 上传凭证 API：customerApi.uploadCredential（STS mock，前缀 tmp/{store}/{user}/）；COS 直传组件待 M3/M4 随上传场景接入
- 验收：后端 ContentSecurityTest 6/6（全量 72/72）；type-check 0 错；mp-weixin 构建成功；浏览器端到端：「违规昵称」被拒且弹层保留、改合法昵称保存成功；三任务合计浏览器验收 14/14 通过

## C 端萌系主题规范（首页已落地，后续页面统一遵循）

- 主题真源：`src/styles/petbell.scss`（App.vue 全局引入）+ `uni.scss` 末尾 PetBell SCSS 变量段（两处同源，勿写死色值）
- 页面根节点挂 `pb-page`：奶油底 #FFF6EE + 暖棕文字 + wot 组件主题色自动变珊瑚粉 #FF7D9C（商家端不挂不受影响）
- 共享类：`pb-card`（白底 28rpx 大圆角+暖影）/ `pb-section-title`(+`pb-section-sub`) / `pb-empty` / `pb-tag`；可点元素加 `hover-class="pb-press"` 按压回弹
- 色板：珊瑚粉主色/蜜桃橙渐变/奶酪黄公告/薄荷绿成功/天空蓝信息，四宫格用对应粉彩浅底；图标统一 emoji（🐾🛁🏡💳📞📍⏰📣）不引图标库
- pages.json（真源 app-config/customer）：导航栏/背景 #FFF6EE，tabBar 选中色 #FF7D9C
- 验收：type-check 0 错；mp-weixin 构建成功；H5 浏览器视觉验收 6/6（奶油底/渐变门店卡/粉彩四宫格/粉色价格/tabBar/跳转），控制台 0 error

## 后续任务衔接

- M3 预约流程（appointment 页占位，T3.4 接 serviceItemId/sizeType 参数）、M4 卡/寄养入口占位均已标注对应任务号
- 首页 Banner CARD/RICH_TEXT 跳转目标页待 M4 卡购买/富文本页落地；COS 直传（头像/照片选择后上传）待接 uploadCredential