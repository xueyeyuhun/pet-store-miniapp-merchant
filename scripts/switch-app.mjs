/**
 * 多 app 配置切换（TechDesign 3：商家版小程序同仓库多 app 配置，共享组件与请求层）
 * 用法：node scripts/switch-app.mjs customer|merchant
 * 作用：把 app-config/{side}/pages.json + manifest.json 覆盖到 src/，并生成 src/config/side.ts
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const side = process.argv[2]
if (!['customer', 'merchant'].includes(side)) {
  console.error('用法: node scripts/switch-app.mjs customer|merchant')
  process.exit(1)
}

const from = join(root, 'app-config', side)
for (const file of ['pages.json', 'manifest.json']) {
  copyFileSync(join(from, file), join(root, 'src', file))
}
mkdirSync(join(root, 'src', 'config'), { recursive: true })
writeFileSync(
  join(root, 'src', 'config', 'side.ts'),
  `// 由 scripts/switch-app.mjs 生成，勿手工修改\nexport const APP_SIDE = '${side}' as const\nexport type AppSide = typeof APP_SIDE\n`
)
console.log(`[switch-app] 已切换到 ${side} 端`)