# 家里局 · 掼蛋记分本

为家人和朋友共享掼蛋对局、升级结果、个人胜率和搭档数据的网页应用。

## 本地开发

需要 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run d1:migrate:local
npm run dev
```

开发时，Vite 提供前端热更新，Pages Functions 由 Wrangler 本地运行；本地 D1 数据保存在 `.wrangler/state`。

## Cloudflare Pages 部署

1. 创建 D1 数据库：

   ```bash
   npm run d1:create
   ```

2. 将命令输出的数据库 ID 填入 [wrangler.jsonc](./wrangler.jsonc) 的 `database_id`。当前占位 ID 仅供本地开发使用。
3. 把迁移应用到远程 D1：

   ```bash
   npm run d1:migrate:remote
   ```

4. 在 Cloudflare Pages 项目中设置构建命令 `npm run build`、输出目录 `dist`，并添加 D1 绑定：变量名为 `DB`，选择刚创建的数据库。
5. 确认项目部署了 `functions/` 目录中的 Pages Functions。

构建与检查：

```bash
npm run build
npm run lint
```

## 记分与个性数据

- 每局记录两队各两位成员和输队；赢家默认记 1 分，光头时记 2 分。光头由录入者勾选。
- 记分页面底部展示已确认的牌桌规则，包括“光头算两分”和“A3 没打出算输”。
- 个人胜率按 `胜场 ÷ (胜场 + 负场)` 计算，平局不计入分母；排行榜按胜率、胜场、对局数排序。
- “最佳搭档 / 最损队友”按个人与同一搭档的胜率计算；同一组合至少记录 3 局，并且有两组搭档可比较后才显示，避免样本过少。
- 头像可从内置表情中选择，也可以上传 JPG、PNG 或 WebP 照片。照片会在浏览器端压缩并保存为头像；任何访问者都能修改头像。

## 公开记分板说明

当前模式无需登录：任何能访问网站的人都可以查看、新增对局和更改头像。写入接口限制了字段、请求体大小和单 IP 写入频率，但没有身份验证，也不支持修改或删除对局；公开部署前请确认接受这一点，且不要录入隐私信息。
