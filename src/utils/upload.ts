/**
 * 图片上传工具（T2.12 / TechDesign 5.7 G-12）：
 * 申请 COS STS 临时凭证（15 分钟有效、限定 tmp/{storeId}/{customerId}/ 前缀）→ 客户端 POST 表单直传 COS →
 * 返回持久化 https URL，由业务接口登记内容安全检测（G-12）。
 * 后端未配置 COS 密钥（dev/mock）返回 mock 凭证时降级为本地预览（persisted=false），不得提交入库。
 */
import { customerApi, type UploadCredential } from '@/api/customer'
import { merchantApi, type MerchantUploadCredential } from '@/api/merchant'

export interface UploadResult {
  /** 持久化后的 COS https URL；mock 降级时为本地临时路径（仅预览） */
  url: string
  /** 是否已持久化到对象存储；false 时调用方不得提交给后端入库 */
  persisted: boolean
}

/** 纯 JS UTF-8 编码（小程序端无 TextEncoder） */
function utf8Bytes(str: string): number[] {
  const out: number[] = []
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i)
    if (code < 0x80) {
      out.push(code)
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      // 代理对（emoji 等）
      const next = str.charCodeAt(++i)
      code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
      out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    }
  }
  return out
}

function rotl(n: number, s: number): number {
  return ((n << s) | (n >>> (32 - s))) >>> 0
}

/** SHA-1（纯 JS，返回 20 字节数组） */
function sha1Bytes(bytes: number[]): number[] {
  const bitLen = bytes.length * 8
  const msg = bytes.slice()
  msg.push(0x80)
  while (msg.length % 64 !== 56) msg.push(0)
  const hi = Math.floor(bitLen / 0x100000000)
  const lo = bitLen >>> 0
  msg.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff)
  msg.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff)

  let h0 = 0x67452301
  let h1 = 0xefcdab89
  let h2 = 0x98badcfe
  let h3 = 0x10325476
  let h4 = 0xc3d2e1f0
  const w = new Array<number>(80)
  for (let i = 0; i < msg.length; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] = ((msg[i + j * 4] << 24) | (msg[i + j * 4 + 1] << 16) |
        (msg[i + j * 4 + 2] << 8) | msg[i + j * 4 + 3]) >>> 0
    }
    for (let j = 16; j < 80; j++) {
      w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1)
    }
    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4
    for (let j = 0; j < 80; j++) {
      let f: number
      let k: number
      if (j < 20) {
        f = (b & c) | (~b & d)
        k = 0x5a827999
      } else if (j < 40) {
        f = b ^ c ^ d
        k = 0x6ed9eba1
      } else if (j < 60) {
        f = (b & c) | (b & d) | (c & d)
        k = 0x8f1bbcdc
      } else {
        f = b ^ c ^ d
        k = 0xca62c1d6
      }
      const temp = (rotl(a, 5) + f + e + k + w[j]) >>> 0
      e = d
      d = c
      c = rotl(b, 30)
      b = a
      a = temp
    }
    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
  }
  const out: number[] = []
  for (const h of [h0, h1, h2, h3, h4]) {
    out.push((h >>> 24) & 0xff, (h >>> 16) & 0xff, (h >>> 8) & 0xff, h & 0xff)
  }
  return out
}

function toHex(bytes: number[]): string {
  return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join('')
}

function sha1Hex(str: string): string {
  return toHex(sha1Bytes(utf8Bytes(str)))
}

function hmacSha1Hex(key: string, message: string): string {
  const blockSize = 64
  const keyBytes = utf8Bytes(key)
  const padded = (keyBytes.length > blockSize ? sha1Bytes(keyBytes) : keyBytes).slice()
  while (padded.length < blockSize) padded.push(0)
  const innerPad: number[] = []
  const outerPad: number[] = []
  for (let i = 0; i < blockSize; i++) {
    innerPad.push(padded[i] ^ 0x36)
    outerPad.push(padded[i] ^ 0x5c)
  }
  const innerHash = sha1Bytes(innerPad.concat(utf8Bytes(message)))
  return toHex(sha1Bytes(outerPad.concat(innerHash)))
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function base64Encode(bytes: number[]): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0
    out += BASE64_CHARS[b0 >> 2]
    out += BASE64_CHARS[((b0 & 0x03) << 4) | (b1 >> 4)]
    out += i + 1 < bytes.length ? BASE64_CHARS[((b1 & 0x0f) << 2) | (b2 >> 6)] : '='
    out += i + 2 < bytes.length ? BASE64_CHARS[b2 & 0x3f] : '='
  }
  return out
}

function fileExt(path: string): string {
  const m = path.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/)
  return m ? `.${m[1].toLowerCase()}` : '.jpg'
}

/**
 * 构造 COS POST Object 表单字段（COS 标准请求签名）：
 * SignKey = HMAC-SHA1(SecretKey, KeyTime)
 * HttpString = "post\n/\n\n\n"（POST 上传、空参数、空表单头）
 * StringToSign = "sha1\n" + KeyTime + "\n" + SHA1(HttpString) + "\n"
 * Signature = HMAC-SHA1(SignKey, StringToSign)
 * policy 额外限定 bucket 与 key 必须落在 dirPrefix 下（与 STS allowPrefixes 双重约束）。
 */
function buildCosPostForm(cred: UploadCredential | MerchantUploadCredential, key: string): Record<string, string> {
  const start = Math.floor(Date.now() / 1000)
  const expire = Number(cred.expiredTime) || start + 900
  const end = Math.min(expire, start + 900)
  const keyTime = `${start};${end}`
  const policy = base64Encode(utf8Bytes(JSON.stringify({
    expiration: new Date(end * 1000).toISOString(),
    conditions: [
      { bucket: cred.bucket },
      ['starts-with', '$key', cred.dirPrefix]
    ]
  })))
  const signKey = hmacSha1Hex(cred.secretKey, keyTime)
  const httpString = 'post\n/\n\n\n'
  const stringToSign = `sha1\n${keyTime}\n${sha1Hex(httpString)}\n`
  const signature = hmacSha1Hex(signKey, stringToSign)
  return {
    key,
    success_action_status: '200',
    policy,
    'q-sign-algorithm': 'sha1',
    'q-ak': cred.secretId,
    'q-key-time': keyTime,
    'q-sign-time': keyTime,
    'q-signature': signature,
    'x-cos-security-token': cred.sessionToken
  }
}

/**
 * 使用给定 STS 凭证直传 COS（图片/视频通用），返回持久 URL。
 * mock 降级：返回 { url: 本地路径, persisted: false }。
 */
async function uploadWithCredential(
  tempFilePath: string,
  cred: UploadCredential | MerchantUploadCredential,
  defaultExt = '.jpg'
): Promise<UploadResult> {
  if (cred.mock) {
    return { url: tempFilePath, persisted: false }
  }
  const key = `${cred.dirPrefix}${Date.now()}_${Math.random().toString(36).slice(2, 8)}${defaultExt === '.jpg' ? fileExt(tempFilePath) : defaultExt}`
  const formData = buildCosPostForm(cred, key)
  const host = `https://${cred.bucket}.cos.${cred.region}.myqcloud.com`
  await new Promise<void>((resolve, reject) => {
    uni.uploadFile({
      url: `${host}/`,
      filePath: tempFilePath,
      name: 'file',
      formData,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve()
        else reject(new Error(`上传失败（${res.statusCode}）`))
      },
      fail: () => reject(new Error('上传失败，请检查网络后重试'))
    })
  })
  return { url: `${host}/${key}`, persisted: true }
}

/**
 * 上传本地临时图片到 COS，返回持久 URL。
 * mock 降级：返回 { url: 本地路径, persisted: false }，调用方仅用于预览、不得入库。
 */
export async function uploadImage(tempFilePath: string): Promise<UploadResult> {
  const cred = await customerApi.uploadCredential()
  return uploadWithCredential(tempFilePath, cred)
}

/** 商家端上传图片（tmp/{storeId}/staff/{staffId}/，B-M3 日报图片） */
export async function uploadMerchantImage(tempFilePath: string): Promise<UploadResult> {
  const cred = await merchantApi.uploadCredential()
  return uploadWithCredential(tempFilePath, cred)
}

/** 商家端上传视频（B-M3 日报视频 ≤60 秒） */
export async function uploadMerchantVideo(tempFilePath: string): Promise<UploadResult> {
  const cred = await merchantApi.uploadCredential()
  return uploadWithCredential(tempFilePath, cred, '.mp4')
}
