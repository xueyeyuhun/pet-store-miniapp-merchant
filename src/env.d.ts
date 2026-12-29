/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 后端 API 根地址 */
  readonly VITE_API_BASE_URL: string
  /** 租户 AppID（X-App-Id） */
  readonly VITE_APP_ID: string
  /** uni-app 编译平台 */
  readonly UNI_PLATFORM: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// uni-app vite 编译时注入 process.env.UNI_PLATFORM
declare const process: { env: Record<string, string | undefined> }

declare module '*.vue' {
  import { DefineComponent } from 'vue'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/ban-types
  const component: DefineComponent<{}, {}, any>
  export default component
}
