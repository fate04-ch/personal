# 个人主页（Astro + Cloudflare Workers + D1 + R2）

零月费全球加速的动态个人主页：网页登录 `/admin` 即可随时写随笔、增删作品、上传随拍照片和修改个人资料，数据存储在 **Cloudflare D1（SQLite）**，上传图片存储在 **Cloudflare R2**，保存后秒级生效。

## 本地开发（自动模拟 D1 与 R2）

```bash
# 安装依赖
pnpm install

# 启动本地开发（默认 http://localhost:4321，自动模拟本地 D1 与 R2）
pnpm dev
```

- 默认后台地址：`http://localhost:4321/admin`
- 默认初始密码：`admin123456`（也可复制 `.dev.vars.example` 为 `.dev.vars` 自定义本地初始密码，或在登录后直接在「密码」页修改）

## 部署到 Cloudflare（零月费上线）

### 1. 登录 Cloudflare CLI（仅需一次）
```bash
npx wrangler login
```

### 2. 创建线上 D1 数据库与 R2 存储桶（仅需一次）
在 Cloudflare 控制台先免费开通 R2（按提示验证外币卡/PayPal，免费额度内不扣费），然后在项目根目录运行：

```bash
# 创建 D1 数据库（把终端输出的 database_id 填进 wrangler.jsonc）
npx wrangler d1 create personal-homepage-db

# 创建 R2 图床存储桶
npx wrangler r2 bucket create personal-homepage-uploads

# 初始化线上数据库表结构
pnpm run db:migrate:remote
```

### 3. 设置线上管理密码（加密存储）
```bash
npx wrangler secret put ADMIN_PASSWORD
```

### 4. 一键构建并发布上线
```bash
pnpm run deploy
```

部署完成后终端会打印你的公网 HTTPS 网址（如 `https://personal-homepage.<你的子域>.workers.dev`）。后续在 Cloudflare 控制台 **Workers & Pages → 你的项目 → Settings → Domains & Routes** 中绑定你自己的域名即可。
