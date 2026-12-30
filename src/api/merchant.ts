/** 商家端 API（与顾客端共享请求层，TechDesign 3） */
import { http } from '@/utils/request'

export interface StaffLoginResult {
  token: string
  staffId: string
  name: string
  role: string
  /** 是否已绑定商家小程序 openid（B-1002，仅 wx-login 返回） */
  openidBound?: boolean
}

/** 当前登录员工信息（/api/merchant/auth/me，RuoYi user/roles/permissions 结构） */
export interface StaffMe {
  user: {
    userId: string
    userName: string
    nickName: string
    avatar: string
    storeId: string
  }
  roles: string[]
  permissions: string[]
  /** 是否已绑定订阅消息 openid（B-1002） */
  openidBound: boolean
}

/** 待办条目（B-1001 / T4.12） */
export interface TodoItem {
  todoKey: string
  category: 'NEW_APPOINTMENT' | 'PENDING_REDEEM' | 'REFUND_REQUEST' | 'NO_SHOW_WARNING' | 'BOARDING_TODAY' | 'CHANGE_REQUEST' | string
  categoryLabel: string
  title: string
  content: string
  bizType?: string
  bizId?: string
  bizTime?: string
  read: boolean
  readAt?: string
  staffId?: string
  staffName?: string
  customerId?: string
  orderId?: string
}

/** 待办聚合视图：unreadCount 与未读条目数一致 */
export interface TodoSummary {
  totalCount: number
  unreadCount: number
  counts: Record<string, number>
  items: TodoItem[]
}

/** B-M1/B-M2 商家端预约视图（与后端 toAppointmentViews 同源，金额单位分） */
export interface MerchantAppointmentView {
  id: string
  appointNo: string
  orderId?: string | null
  orderNo?: string | null
  orderStatus?: string | null
  payMethod?: string | null
  payAmount?: string | null
  refundedAmount?: string | null
  customerId?: string | null
  customerNickname?: string | null
  /** G-8 按角色脱敏后的手机号 */
  customerPhone?: string | null
  customerPhoneTail?: string | null
  petId?: string | null
  petName?: string | null
  /** C-405 宠物性格提示（接待/核销时提示注意事项） */
  temperamentNote?: string | null
  sizeType?: string | null
  serviceItemId?: string | null
  serviceName?: string | null
  durationMinutes?: number | null
  price?: string | null
  staffId?: string | null
  staffName?: string | null
  appointDate: string
  startTime: string
  endTime: string
  status: string
  remark?: string | null
  rescheduleCount?: number
  redeemStaffName?: string | null
  arrivedAt?: string | null
  doneAt?: string | null
  /** B-404 对比照（JSON 字符串，前端 parse 后用） */
  beforePhotos?: string | null
  afterPhotos?: string | null
  /** B-806 作品集开关：1 已开启 / 0 或 null 未开启（默认关闭，未勾选不外露） */
  portfolioEnabled?: number | null
  createdAt?: string | null
}

/** B-M3 寄养单条目（今日寄养清单） */
export interface MerchantBoardingItem {
  boardingId: string
  boardingNo: string
  orderId?: string | null
  customerId?: string | null
  roomTypeId?: string | null
  roomTypeName?: string | null
  roomId?: string | null
  roomNo?: string | null
  checkInDate: string
  checkOutDate: string
  actualCheckInAt?: string | null
  actualCheckOutAt?: string | null
  petCount?: number | null
  petNames?: string[] | null
  status: string
  specialNote?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
  overdueDays?: number | null
}

/** 今日寄养清单（B-706，商家端只读聚合） */
export interface TodayBoardingList {
  date: string
  todayCheckIns: MerchantBoardingItem[]
  todayCheckOuts: MerchantBoardingItem[]
  overdueCheckOuts: MerchantBoardingItem[]
  inHouseGroups: { roomTypeId?: string | null; roomTypeName?: string | null; items: MerchantBoardingItem[] }[]
  uncheckedOutReminderCount: number
  /** C-606 提前离店政策：是否退差价 */
  earlyCheckoutRefund: boolean
  /** C-606 提前离店政策文案（办理弹层明示） */
  earlyCheckoutPolicyText: string
}

/** C-606 延住结果：离店日期更新 + 补款单（差额） */
export interface ExtendBoardingResult {
  boardingId: string
  checkOutDate: string
  extendDays: number
  /** 补差价（分），0 表示无需补款 */
  supplementAmount: string
  supplementOrderId?: string | null
}

/** B-705 提前离店结果：按政策退差价或不退 */
export interface EarlyCheckoutResult {
  boardingId: string
  status: string
  earlyDays: number
  refundEnabled: boolean
  /** 实际退款金额（分） */
  refundedAmount: string
  policyText: string
}

/** 可分配房间（B-703 入住） */
export interface BoardingRoomOption {
  id: string
  roomTypeId?: string | null
  roomNo: string
  status?: number | string | null
}

/** B-M3 寄养日报 */
export interface MerchantDailyReport {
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

/** B-M3 发布/修改日报请求 */
export interface DailyReportPayload {
  boardingId: string
  reportDate?: string
  content?: string
  photoUrls?: string[]
  videoUrl?: string
  videoDurationSeconds?: number
  feedingStatus?: string
  stoolStatus?: string
  statusNote?: string
}

/** B-M4 卡流水（只读 append-only） */
export interface MerchantCardTransaction {
  id: string
  cardId: string
  transType: string
  principalChange: string
  bonusChange: string
  timesChange: number
  principalAfter: string
  bonusAfter: string
  timesAfter: number
  remark?: string | null
  createdAt: string
}

/** B-M4 客户详情中的持卡摘要 */
export interface MerchantCustomerCard {
  id: string
  templateId?: string | null
  templateName?: string | null
  cardType: 'STORED_VALUE' | 'TIMES' | string
  status: string
  principalBalance: string
  bonusBalance: string
  remainTimes: number
  expireAt?: string | null
  openSource?: string | null
}

/** B-M4 客户详情（手机号按角色脱敏） */
export interface MerchantCustomerDetail {
  id: string
  nickname?: string | null
  phone?: string | null
  phoneTail?: string | null
  status?: string
  lastVisitAt?: string | null
  pets?: { id: string; name: string; species?: string; sizeType?: string; temperamentNote?: string | null }[]
  cards?: MerchantCustomerCard[]
}

/** B-M4 客户列表条目 */
export interface MerchantCustomerSummary {
  id: string
  nickname?: string | null
  phone?: string | null
  phoneTail?: string | null
  lastVisitAt?: string | null
  status?: string
}

/** 商家端上传凭证（同顾客端 COS STS 结构） */
export interface MerchantUploadCredential {
  mock: boolean
  secretId: string
  secretKey: string
  sessionToken: string
  expiredTime: number
  bucket: string
  region: string
  dirPrefix: string
}

export const merchantApi = {
  /** 账号密码登录（B-202，错误 5 次锁 15 分钟由后端控制） */
  login: (storeId: number, phone: string, password: string) =>
    http.post<StaffLoginResult>(
      '/api/merchant/auth/login',
      { storeId, phone, password },
      { anonymous: true }
    ),
  /**
   * 商家小程序微信授权 + 手机号匹配员工登录（B-202）：
   * phoneCode 为 getPhoneNumber 组件返回的 code；jsCode 为 uni.login 取到的微信登录 code（绑定 openid，B-1002）；
   * dev mock 模式可直传 phone。appId 缺省由请求头 X-App-Id 提供。
   */
  wxLogin: (data: { appId?: string; phoneCode?: string; phone?: string; jsCode?: string }) =>
    http.post<StaffLoginResult>('/api/merchant/auth/wx-login', data, { anonymous: true }),
  /** 当前登录员工信息（含 openidBound） */
  me: () => http.get<StaffMe>('/api/merchant/auth/me'),
  /** 待办中心聚合（B-1001）：按角色过滤，实时查询 */
  todoSummary: () => http.get<TodoSummary>('/api/merchant/todo/summary'),
  /** 单条待办已读（幂等） */
  todoRead: (todoKey: string) =>
    http.put<void>(`/api/merchant/todo/${encodeURIComponent(todoKey)}/read`),
  /** 当前可见待办全部已读 */
  todoReadAll: () => http.put<void>('/api/merchant/todo/read-all'),
  /** B-1002 商家端已配置订阅消息模板（scene → templateId，N-9/N-10/N-11） */
  subscribeTemplates: () => http.get<Record<string, string>>('/api/merchant/message/subscribe-templates'),
  /** B-1002 上报员工订阅授权额度 */
  subscribeAuthorize: (data: { scene?: string; templateId?: string; count?: number }) =>
    http.post<{ templateId: string; remainCount: number }>('/api/merchant/message/subscribe-authorize', data),

  /** B-M1 今日/区间预约列表（TECHNICIAN 仅本人） */
  listAppointments: (params?: { date?: string; startDate?: string; endDate?: string; staffId?: string; status?: string }) =>
    http.get<MerchantAppointmentView[]>('/api/merchant/appointment/list', params),
  /** B-M2 核销状态流转：BOOKED→ARRIVED→IN_SERVICE→DONE；DONE 可回填体重（C-406） */
  transitAppointment: (appointmentId: string, targetStatus: string, weight?: string | number) =>
    http.post<{ appointmentId: string; status: string }>(
      `/api/merchant/appointment/${appointmentId}/transit`,
      weight === undefined || weight === '' ? { targetStatus } : { targetStatus, weight }
    ),
  /** B-M2 撞号候选：手机号后四位 + 日期（默认今天）查 BOOKED/ARRIVED 预约 */
  collisionCandidates: (phoneTail: string, date?: string) =>
    http.get<MerchantAppointmentView[]>('/api/merchant/appointment/collision-candidates', { phoneTail, date }),
  /** B-M2 手动标记爽约：BOOKED→NO_SHOW */
  markNoShow: (appointmentId: string) =>
    http.post<{ appointmentId: string; status: string }>(`/api/merchant/appointment/${appointmentId}/no-show`),

  /** B-404 P1 对比照上传（仅 DONE，before/after 各 ≤3 张，G-12 送检，覆盖式保存） */
  saveComparisonPhotos: (appointmentId: string, data: { beforePhotos: string[]; afterPhotos: string[] }) =>
    http.post(`/api/merchant/appointment/${appointmentId}/comparison-photos`, data),
  /** B-806 作品集开关（enable=true 开启，每技师 ≤9 张） */
  togglePortfolio: (appointmentId: string, enable: boolean) =>
    http.post(`/api/merchant/appointment/${appointmentId}/portfolio`, { enable }),

  /** B-M3/B-706 今日寄养清单（date 缺省今天） */
  todayBoardings: (date?: string) =>
    http.get<TodayBoardingList>('/api/merchant/boarding/today', date ? { date } : undefined),
  /** B-703 入住可分配房间 */
  availableBoardingRooms: (boardingId: string) =>
    http.get<BoardingRoomOption[]>(`/api/merchant/boarding/${boardingId}/available-rooms`),
  /** B-703 办理入住 */
  checkInBoarding: (boardingId: string, roomId: string) =>
    http.post<Record<string, any>>(`/api/merchant/boarding/${boardingId}/check-in`, { roomId }),
  /** B-703 办理退房（超时离店返回补差价提示 checkOutTiming） */
  checkOutBoarding: (boardingId: string) =>
    http.post<Record<string, any>>(`/api/merchant/boarding/${boardingId}/check-out`),
  /** C-606 延住确认：更新离店日期并按差价生成补款单（顾客订单中心支付） */
  extendBoarding: (boardingId: string, newCheckOutDate: string) =>
    http.post<ExtendBoardingResult>(`/api/merchant/boarding/${boardingId}/extend`, { newCheckOutDate }),
  /** B-705 提前离店确认：按门店政策退差价或不退（写退款流水） */
  earlyCheckOutBoarding: (boardingId: string) =>
    http.post<EarlyCheckoutResult>(`/api/merchant/boarding/${boardingId}/early-checkout`),
  /** B-M3 发布/修改寄养日报（首次发布触发 N-3） */
  publishDailyReport: (data: DailyReportPayload) =>
    http.post<MerchantDailyReport>('/api/merchant/daily-report', data),
  /** B-M3 某寄养单全部日报（按日期倒序，用于回看与修改） */
  listDailyReports: (boardingId: string) =>
    http.get<MerchantDailyReport[]>(`/api/merchant/boarding/${boardingId}/daily-report`),

  /** B-M4 客户搜索（手机号/昵称/尾号） */
  customerList: (keyword: string, pageNum = 1, pageSize = 10) =>
    http.get<{ list: MerchantCustomerSummary[]; total: number }>('/api/merchant/customer/list', {
      keyword,
      pageNum,
      pageSize
    }),
  /** B-M4/B-801 客户详情（含持卡摘要） */
  customerDetail: (customerId: string) =>
    http.get<MerchantCustomerDetail>(`/api/merchant/customer/${customerId}`),
  /** B-M4 卡流水（店长及以上） */
  cardTransactions: (cardId: string) =>
    http.get<MerchantCardTransaction[]>(`/api/merchant/card/${cardId}/transactions`),
  /** B 端上传凭证（tmp/{storeId}/staff/{staffId}/） */
  uploadCredential: () => http.get<MerchantUploadCredential>('/api/merchant/content/upload-credential')
}
