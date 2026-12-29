/** 顾客端 API（与后端 com.petbell.module.* 控制器一一对应，后续任务逐步补齐） */
import { http } from '@/utils/request'
import type { PageResult } from '@/types/api'

/** 服务项目（后端 ServiceItem，金额单位分 G-1） */
export interface ServiceItem {
  /** 雪花 ID 后端序列化为字符串，防 JS 精度丢失 */
  id: string
  categoryId: string
  name: string
  imageUrl?: string
  description?: string
  durationMinutes: number
  /** 金额 Long 存分，后端序列化为字符串（G-1） */
  basePrice: string
  status: number
  sortOrder: number
}

/** 服务分类（C-301，仅启用分类） */
export interface ServiceCategory {
  id: string
  name: string
  sortOrder: number
  status: number
}

/** 体型价档（B-303/C-302）：price 缺省表示未配置，C 端「到店询价」 */
export interface ServicePriceEntry {
  sizeType: 'S' | 'M' | 'L' | 'XL'
  /** 金额分，Long 序列化为字符串；后端 non_null 省略未配置档的 price */
  price?: string
}

/** 服务详情（C-302）：服务项 + 四档体型价 */
export interface ServiceDetail {
  item: ServiceItem
  prices: ServicePriceEntry[]
}

export interface LoginResult {
  token: string
  customerId: string
  isNew: boolean
  nickname?: string | null
  avatarUrl?: string | null
  phoneBound: boolean
  privacyAgreed: boolean
}

/** 当前登录者完整资料（C-103 我的页） */
export interface CustomerProfile {
  customerId: string
  storeId: string
  nickname?: string | null
  avatarUrl?: string | null
  /** 本人可见全号（G-8 脱敏针对商家端） */
  phone?: string | null
  phoneBound: boolean
  privacyAgreed: boolean
  /** NORMAL / CANCEL_PENDING / CANCELED（C-707） */
  status: string
  /** 注销申请时间/冷静期截止（仅 CANCEL_PENDING 时返回） */
  cancelApplyAt?: string
  cancelDeadline?: string
}

/** 首页 Banner（C-202，仅上架项按排序） */
export interface StoreBanner {
  imageUrl: string
  jumpType?: 'NONE' | 'SERVICE' | 'CARD' | 'RICH_TEXT'
  jumpTarget?: string
  sortOrder?: number
  status?: number
}

/** 首页聚合（C-201~204，匿名） */
export interface StoreHome {
  storeId: string
  name: string
  logoUrl?: string
  phone?: string
  address?: string
  latitude?: number
  longitude?: number
  businessHours: Record<string, [string, string] | null>
  todayHours?: [string, string] | null
  openNow: boolean
  banners: StoreBanner[]
  announcement?: { enabled?: boolean; text?: string }
  switches: {
    slotGranularityMinutes: number
    bookableDays: number
    forcePrepay: boolean
    allowPayAtStore: boolean
    /** 距预约开始前 N 小时可免费取消（C-309） */
    freeCancelHours: number
    /** 提前预约最短提前量（分钟） */
    minLeadMinutes: number
  }
}

/** 站内信（C-706 消息中心） */
export interface CustomerMessage {
  id: string
  category: 'APPOINTMENT' | 'REFUND' | 'CARD' | 'SYSTEM'
  title: string
  content: string
  bizType?: string
  bizId?: string
  createdAt: string
  readAt?: string
}

/** 注销申请结果（C-707） */
export interface CancelResult {
  status: string
  cancelApplyAt: string
  cancelDeadline: string
}

/** COS STS 临时上传凭证（T2.12，限定 tmp/{storeId}/{customerId}/ 前缀） */
export interface UploadCredential {
  /** 后端未配置 COS 密钥（dev/mock）时为 true，凭证不可用于真实上传 */
  mock: boolean
  secretId: string
  secretKey: string
  sessionToken: string
  expiredTime: number
  bucket: string
  region: string
  dirPrefix: string
}

/** C-304 可预约技师（仅在职 is_technician=1；停用即不可见） */
export interface AppointmentTechnician {
  id: string
  name: string
  avatarUrl?: string | null
  intro?: string | null
  /** 同时传 date + serviceItemId 时返回：该技师该日是否有可约时段 */
  available?: boolean
}

export type AppointmentSizeType = 'S' | 'M' | 'L' | 'XL'
export type AppointmentPayMethod = 'WECHAT' | 'CARD_BALANCE' | 'CARD_TIMES' | 'PAY_AT_STORE'

/** C-303~C-307 提交预约请求 */
export interface CreateAppointmentPayload {
  serviceItemId: string
  petId: string
  staffId?: string
  appointDate: string
  startTime: string
  sizeType?: AppointmentSizeType
  remark?: string
  payMethod?: AppointmentPayMethod
  /** 卡支付（CARD_BALANCE / CARD_TIMES）必传：使用的会员卡 ID */
  cardId?: string
}

/** C-306 预约确认快照（与落库 appointment 快照一致） */
export interface AppointmentConfirm {
  id: string
  appointNo: string
  serviceItemId: string
  serviceName: string
  petId: string
  petName: string
  sizeType?: AppointmentSizeType
  durationMinutes: number
  /** 金额分，Long 序列化为字符串 */
  price: string
  staffId: string
  staffName: string
  appointDate: string
  startTime: string
  endTime: string
  status: string
  remark?: string | null
  payMethod?: AppointmentPayMethod | null
}

/** 卡种模板（C-501 卡商城 / B-601 卡种管理） */
export interface CardTemplate {
  id: string
  name: string
  cardType: 'STORED_VALUE' | 'TIMES'
  /** 售价（分） */
  salePrice: string
  /** 储值本金（分） */
  principalAmount: string
  /** 赠送金（分） */
  bonusAmount: string
  totalTimes: number
  /** 次卡适用服务 ID JSON 数组，null 表示不限服务 */
  applicableServiceIds?: string | null
  /** 有效天数（null 永久） */
  validDays?: number | null
  status: number
}

/** 客户持卡（C-504 / B-605） */
export interface CustomerCard {
  id: string
  customerId: string
  templateId: string
  cardType: 'STORED_VALUE' | 'TIMES'
  /** 本金余额（分） */
  principalBalance: string
  /** 赠送金余额（分） */
  bonusBalance: string
  remainTimes: number
  applicableServiceIds?: string | null
  status: 'NORMAL' | 'FROZEN' | 'EXPIRED' | 'REFUNDED'
  expireAt?: string | null
  /** ONLINE 线上购卡 / OFFLINE 线下开卡 */
  openSource?: string
  version?: number
  /** 卡种名称（后端回填，便于展示） */
  templateName?: string | null
}

/** 卡流水（G-6 append-only 只读） */
export interface CardTransaction {
  id: string
  cardId: string
  transType: string
  /** 本金变动（分，正入负出） */
  principalChange: string
  bonusChange: string
  timesChange: number
  principalAfter: string
  bonusAfter: string
  timesAfter: number
  orderId?: string | null
  operatorStaffId?: string | null
  remark?: string | null
  createdAt: string
}

/** C-501 购卡下单结果 */
export interface CardPurchaseOrder {
  orderId: string
  orderNo: string
  payAmount: string
  status: string
}

/** T3.6 微信支付预付参数（mock=true 时走联调模拟支付） */
export interface PrepayResult {
  orderId: string
  orderNo: string
  payAmount: string
  appId: string
  timeStamp: string
  nonceStr: string
  package: string
  signType: string
  paySign: string
  mock: boolean
}

/** C-310 我的预约视图（与后端 toView 同源快照，金额单位分） */
export interface CustomerAppointmentView {
  id: string
  appointNo: string
  orderId?: string | null
  orderNo?: string | null
  orderStatus?: string | null
  payMethod?: string | null
  payAmount?: string | null
  serviceItemId: string
  serviceName: string
  petId: string
  petName: string
  sizeType?: AppointmentSizeType
  durationMinutes: number
  price: string
  staffId?: string | null
  staffName?: string | null
  appointDate: string
  startTime: string
  endTime: string
  status: string
  remark?: string | null
  rescheduleCount?: number
  originAppointId?: string | null
}

/** C-315 爽约阻断状态 */
export interface AppointmentRestriction {
  noShowCount: number
  blockThreshold: number
  blocked: boolean
  message?: string | null
}

/** C-310 改期请求 */
export interface ReschedulePayload {
  appointDate: string
  startTime: string
  staffId?: string
  reason?: string
}

/** C-310 改期结果：RESCHEDULED=直接改期成功；PENDING_APPROVAL=已提交待门店审批 */
export interface RescheduleResult {
  mode: 'RESCHEDULED' | 'PENDING_APPROVAL'
  appointmentId?: string
  requestId?: string
  appointment?: CustomerAppointmentView
}

/** C-603 我的寄养列表条目 */
export interface BoardingListItem {
  boardingId: string
  boardingNo: string
  orderId?: string | null
  roomTypeId?: string | null
  roomTypeName?: string | null
  roomNo?: string | null
  checkInDate: string
  checkOutDate: string
  actualCheckInAt?: string | null
  actualCheckOutAt?: string | null
  petCount?: number
  petNames?: string[]
  status: string
  specialNote?: string | null
  overdueDays?: number
}

/** C-604 寄养日报（按日期倒序直查） */
export interface BoardingDailyReport {
  id: string
  boardingOrderId: string
  reportDate: string
  content?: string | null
  photoUrls?: string[] | null
  videoUrl?: string | null
  videoDurationSeconds?: number | null
  feedingStatus?: string | null
  stoolStatus?: string | null
  statusNote?: string | null
  publishedAt?: string | null
}

/** C-601 寄养房型（含日期区间剩余可订量，BR-4） */
export interface BoardingRoomType {
  id: string
  name: string
  imageUrl?: string | null
  /** 日价（分） */
  dailyPrice: string
  facility?: string | null
  /** 该日期区间剩余可订量（启用房间数 − 区间占用） */
  remainingRooms: number
  /** 启用房间总数 */
  capacity: number
}

/** C-607 当前生效寄养协议（门店未配置时 version/text 为空） */
export interface BoardingAgreement {
  version?: string | null
  text?: string | null
}

/** C-608 疫苗告警 */
export interface VaccineWarning {
  petId: string
  petName: string
  /** NO_RECORD 未建档疫苗 / EXPIRED 已过期或未登记到期日 */
  reason: string
  message: string
}

/** C-608 疫苗校验结果（HARD 拦截 / SOFT 提示 / OFF 不校验） */
export interface VaccineCheckResult {
  mode: string
  compliant: boolean
  warnings: VaccineWarning[]
}

/** C-602 寄养预订请求 */
export interface CreateBoardingPayload {
  roomTypeId: string
  checkInDate: string
  checkOutDate: string
  petIds: string[]
  /** 喂食/用药特殊交代 ≤500 字 */
  specialNote?: string
  /** 顾客端仅 WECHAT / PAY_AT_STORE；为空按门店开关取默认 */
  payMethod?: 'WECHAT' | 'PAY_AT_STORE'
  /** C-609 紧急联系人（必填，可与主人为同一人） */
  emergencyContactName: string
  emergencyContactPhone: string
  /** C-607 是否已阅读并同意《寄养协议》 */
  agreementAccepted?: boolean
  agreementVersion?: string
}

/** 寄养单宠物关联快照（G-2） */
export interface BoardingOrderPet {
  id?: string
  petId?: string
  petNameSnapshot?: string
  sizeTypeSnapshot?: string
}

/** C-602/C-603 寄养单详情视图 */
export interface BoardingDetail {
  id: string
  boardingNo: string
  orderId?: string | null
  orderNo?: string | null
  orderStatus?: string | null
  orderAmount?: string | null
  payMethod?: string | null
  roomTypeId?: string | null
  roomTypeName?: string | null
  checkInDate: string
  checkOutDate: string
  actualCheckInAt?: string | null
  actualCheckOutAt?: string | null
  petCount?: number | null
  dailyPrice?: string | null
  totalAmount?: string | null
  status: string
  specialNote?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
  agreementVersion?: string | null
  agreementSignedAt?: string | null
  pets?: BoardingOrderPet[]
  /** C-608 SOFT 模式下单成功附带的疫苗告警 */
  vaccineCheckMode?: string
  vaccineWarnings?: VaccineWarning[]
}

/** C-506 退卡政策（退卡退款说明 / 有效期规则） */
export interface CardPolicy {
  refundPolicy: string
  expireRule: string
}

/** C-701 统一订单列表条目 */
export interface CustomerOrderView {
  id: string
  orderNo: string
  orderType: 'APPOINTMENT' | 'BOARDING' | 'CARD_PURCHASE' | 'SUPPLEMENT' | 'CASHIER' | string
  orderTypeLabel?: string | null
  bizId?: string | null
  originOrderId?: string | null
  originalAmount?: string | null
  discountAmount?: string | null
  payAmount?: string | null
  refundedAmount?: string | null
  status: string
  payMethod?: string | null
  cardId?: string | null
  paidAt?: string | null
  finishedAt?: string | null
  canceledAt?: string | null
  createdAt?: string | null
  snapshot?: Record<string, any> | null
}

/** C-702 支付/退款流水 */
export interface PaymentRecordView {
  id: string
  recordType: string
  payMethod?: string | null
  amount: string
  outRefundNo?: string | null
  remark?: string | null
  createdAt?: string | null
}

/** C-702 订单详情 */
export interface CustomerOrderDetail extends CustomerOrderView {
  paymentRecords: PaymentRecordView[]
  refundableAmount?: string | null
  relatedPage?: string | null
}

export const customerApi = {
  /** 健康检查（T2.1 验收接口，验证前后端联通） */
  health: () => http.get<string>('/health', undefined, { anonymous: true, toast: false }),
  /** 静默登录（C-101，code 由 uni.login 获取；本地已同意隐私协议时随登录上报补留痕） */
  login: (appId: string, code: string, privacyAgreed?: boolean) =>
    http.post<LoginResult>('/api/customer/auth/login', { appId, code, privacyAgreed }, { anonymous: true }),
  /** 当前登录者完整资料 */
  me: () => http.get<CustomerProfile>('/api/customer/auth/me'),
  /** C-103 修改昵称/头像 */
  updateProfile: (data: { nickname?: string; avatarUrl?: string }) =>
    http.put<void>('/api/customer/auth/profile', data),
  /** C-102 手机号绑定：小程序传 getPhoneNumber code；H5/dev mock 直传 phone */
  bindPhone: (data: { code?: string; phone?: string }) =>
    http.post<{ phone: string; phoneBound: boolean }>('/api/customer/auth/phone', data),
  /** C-104 隐私协议同意留痕（幂等） */
  agreePrivacy: () => http.post<void>('/api/customer/auth/privacy-agree'),
  /** 服务分类列表（C-301，未登录可浏览） */
  serviceCategories: () =>
    http.get<ServiceCategory[]>('/api/customer/service/categories', undefined, { anonymous: true }),
  /** 服务列表（C-301，可按分类筛选；未登录可浏览） */
  serviceList: (categoryId?: string) =>
    http.get<ServiceItem[]>('/api/customer/service/list', categoryId ? { categoryId } : undefined, { anonymous: true }),
  /** 服务详情 + 体型价目表（C-302） */
  serviceDetail: (id: string) =>
    http.get<ServiceDetail>(`/api/customer/service/${id}/detail`, undefined, { anonymous: true }),
  /** 首页门店聚合（C-201~204，未登录可浏览） */
  storeHome: () => http.get<StoreHome>('/api/customer/store/home', undefined, { anonymous: true }),
  /** C-304 可预约技师列表（仅在职技师；传 date + serviceItemId 时附带 available） */
  appointmentTechnicians: (params?: { date?: string; serviceItemId?: string }) =>
    http.get<AppointmentTechnician[]>('/api/customer/appointment/technicians', params, { anonymous: true }),
  /** C-305 可约槽位（BR-1）；staffId 缺省 = 不指定技师，对所有在职技师求并集 */
  appointmentSlots: (params: { staffId?: string; date: string; serviceItemId: string }) =>
    http.get<string[]>('/api/customer/appointment/slots', params, { anonymous: true }),
  /** C-303~C-307 提交预约（需登录；返回与落库一致的确认快照） */
  createAppointment: (data: CreateAppointmentPayload) =>
    http.post<AppointmentConfirm>('/api/customer/appointment', data),
  /** C-310 我的预约列表（status 空=全部；UNDONE/PENDING=待服务；DONE=已完成；CANCELED=已取消/爽约） */
  appointmentList: (status?: string) =>
    http.get<CustomerAppointmentView[]>('/api/customer/appointment/list', status ? { status } : undefined),
  /** C-309 取消预约（≥N 小时免费取消；预付原路退款/到店付直接关单） */
  cancelAppointment: (appointmentId: string) =>
    http.post<void>(`/api/customer/appointment/${appointmentId}/cancel`),
  /** C-310 申请改期（免费取消窗口内直接改期；窗口外生成 PENDING 申请进待办中心） */
  rescheduleAppointment: (appointmentId: string, data: ReschedulePayload) =>
    http.post<RescheduleResult>(`/api/customer/appointment/${appointmentId}/reschedule`, data),
  /** C-315 爽约阻断状态（爽约次数 / 阈值 / 是否禁止线上预约） */
  appointmentRestriction: () => http.get<AppointmentRestriction>('/api/customer/appointment/restriction'),
  /** C-601 房型列表含区间剩余可订量（未登录可浏览，BR-4） */
  boardingRoomTypes: (params?: { checkIn?: string; checkOut?: string }) =>
    http.get<BoardingRoomType[]>('/api/customer/boarding/room-types', params, { anonymous: true }),
  /** C-607 当前生效寄养协议（未登录可浏览） */
  boardingAgreement: () =>
    http.get<BoardingAgreement>('/api/customer/boarding/agreement', undefined, { anonymous: true }),
  /** C-608 下单前疫苗校验（需登录） */
  boardingVaccineCheck: (data: { petIds: string[]; checkInDate: string }) =>
    http.post<VaccineCheckResult>('/api/customer/boarding/vaccine-check', data, { toast: false }),
  /** C-602 寄养预订（返回寄养单 + 关联订单信息；SOFT 模式附疫苗告警） */
  createBoarding: (data: CreateBoardingPayload) =>
    http.post<BoardingDetail>('/api/customer/boarding', data),
  /** C-603 寄养单详情 */
  boardingDetail: (boardingId: string) =>
    http.get<BoardingDetail>(`/api/customer/boarding/${boardingId}`),
  /** C-605 寄养取消（≥48h 全额退；<48h 扣首日房费；已入住不可取消） */
  cancelBoarding: (boardingId: string) =>
    http.post<void>(`/api/customer/boarding/${boardingId}/cancel`),
  /** C-603 我的寄养列表 */
  myBoardings: () => http.get<BoardingListItem[]>('/api/customer/boarding/list'),
  /** C-604 寄养日报查看（按日期倒序，发布后即时可见） */
  boardingDailyReports: (boardingId: string) =>
    http.get<BoardingDailyReport[]>(`/api/customer/boarding/${boardingId}/daily-report`),
  /** C-701 统一订单列表（tab=ALL/UNPAID/DONE/CANCELED，可按 orderType 筛选） */
  orderList: (params?: { tab?: string; orderType?: string; pageNum?: number; pageSize?: number }) =>
    http.get<PageResult<CustomerOrderView>>('/api/customer/order/list', params),
  /** C-702 订单详情（金额构成/快照/支付退款流水/关联业务单） */
  orderDetail: (orderId: string) =>
    http.get<CustomerOrderDetail>(`/api/customer/order/${orderId}`),
  /** C-506 退卡政策（匿名可读） */
  cardPolicy: () =>
    http.get<CardPolicy>('/api/customer/store/card-policy', undefined, { anonymous: true }),
  /** 消息列表（C-706，倒序） */
  messageList: () => http.get<CustomerMessage[]>('/api/customer/message/list'),
  /** 未读数（我的页角标） */
  messageUnreadCount: () => http.get<{ count: number }>('/api/customer/message/unread-count'),
  /** 单条已读（幂等） */
  messageRead: (id: string) => http.put<void>(`/api/customer/message/${id}/read`),
  /** 全部已读 */
  messageReadAll: () => http.put<void>('/api/customer/message/read-all'),
  /** T4.11 已配置的订阅消息模板（scene → templateId，N-R3 配置化） */
  subscribeTemplates: () => http.get<Record<string, string>>('/api/customer/message/subscribe-templates'),
  /** T4.11 上报订阅授权额度（N-R1：预约成功页/日报页/购卡成功页引导攒额度） */
  subscribeAuthorize: (data: { scene?: string; templateId?: string; count?: number }) =>
    http.post<{ templateId: string; remainCount: number }>('/api/customer/message/subscribe-authorize', data),
  /** C-707 申请注销（7 天冷静期；未完成预约/卡余额/在住寄养阻断） */
  cancelApply: () => http.post<CancelResult>('/api/customer/auth/cancel-apply'),
  /** C-707 冷静期内撤销 */
  cancelRevoke: () => http.post<void>('/api/customer/auth/cancel-revoke'),
  /** T2.12 申请 COS 上传临时凭证（客户端直传） */
  uploadCredential: () => http.get<UploadCredential>('/api/customer/content/upload-credential'),
  /** C-501 卡商城列表（仅在售卡种，未登录可浏览） */
  cardMallList: () =>
    http.get<CardTemplate[]>('/api/customer/card-mall/list', undefined, { anonymous: true }),
  /** C-501 卡种详情 */
  cardMallDetail: (id: string) =>
    http.get<CardTemplate>(`/api/customer/card-mall/${id}`, undefined, { anonymous: true }),
  /** C-501 购卡下单（需登录；返回待支付订单，支付成功后自动开卡） */
  purchaseCard: (templateId: string) =>
    http.post<CardPurchaseOrder>(`/api/customer/card/purchase/${templateId}`),
  /** C-504 我的会员卡列表 */
  myCards: () => http.get<CustomerCard[]>('/api/customer/card/my'),
  /** C-504 我的某张卡流水（仅本人卡可见） */
  cardTransactions: (cardId: string) =>
    http.get<CardTransaction[]>(`/api/customer/card/${cardId}/transactions`),
  /** T3.6 发起微信预付 */
  prepay: (orderId: string) => http.post<PrepayResult>(`/api/customer/pay/prepay/${orderId}`),
  /** T3.6 联调专用：模拟支付成功并触发回调开卡（后端 mock-enabled 时可用） */
  mockPaySuccess: (orderId: string) =>
    http.post<void>(`/api/customer/pay/mock/pay-success/${orderId}`)
}