/** 宠物档案 API（T2.8，C-401~C-403；与后端 CustomerPetController 对应） */
import { http } from '@/utils/request'

export type Species = 'DOG' | 'CAT' | 'OTHER'
export type SizeType = 'S' | 'M' | 'L' | 'XL'

export interface Pet {
  /** 雪花 ID 后端序列化为字符串，防 JS 精度丢失 */
  id: string
  customerId: string
  name: string
  species: Species
  breed: string
  gender: 'MALE' | 'FEMALE'
  weight: number
  sizeType: SizeType
  birthday?: string
  neutered?: boolean
  avatarUrl?: string
  temperamentNote?: string
  status: 'ALIVE' | 'DECEASED'
  createdAt?: string
}

export interface PetForm {
  name?: string
  species?: Species
  breed?: string
  gender?: 'MALE' | 'FEMALE'
  weight?: number
  /** 不传则后端按体重/物种自动建议（C-401 可手动修正） */
  sizeType?: SizeType
  birthday?: string
  neutered?: boolean
  avatarUrl?: string
  temperamentNote?: string
}

export interface HealthRecord {
  id: string
  petId: string
  recordType: 'VACCINE' | 'INTERNAL' | 'EXTERNAL'
  recordDate: string
  productName?: string
  nextDueDate?: string
  photoUrls?: string[]
  recorderSide: 'CUSTOMER' | 'MERCHANT'
}

export interface HealthRecordForm {
  recordType: HealthRecord['recordType']
  recordDate: string
  productName?: string
  nextDueDate?: string
  photoUrls?: string[]
}

/** C-401 体型建议（与后端 PetService.suggestSize 同口径，表单实时联动展示） */
export function suggestSize(species: Species, weight?: number): SizeType {
  if (species === 'CAT') return 'S'
  if (species !== 'DOG' || !weight) return 'M'
  if (weight < 5) return 'S'
  if (weight < 15) return 'M'
  if (weight <= 30) return 'L'
  return 'XL'
}

export const petApi = {
  list: () => http.get<Pet[]>('/api/customer/pet/list'),
  create: (data: PetForm) => http.post<Pet>('/api/customer/pet', data),
  detail: (id: string) => http.get<Pet>(`/api/customer/pet/${id}`),
  update: (id: string, data: PetForm) => http.put<Pet>(`/api/customer/pet/${id}`, data),
  remove: (id: string) => http.del<void>(`/api/customer/pet/${id}`),
  healthRecords: (petId: string) => http.get<HealthRecord[]>(`/api/customer/pet/${petId}/health-records`),
  addHealthRecord: (petId: string, data: HealthRecordForm) =>
    http.post<HealthRecord>(`/api/customer/pet/${petId}/health-records`, data),
  removeHealthRecord: (recordId: string) => http.del<void>(`/api/customer/pet/health-records/${recordId}`)
}