# Ducter for LazyCat

Ducter Home 在懒猫微服后台运行，集中保存对话、任务和设备状态。浏览器、手机与 Worker 通过 Ducter 自带的一次性配对码连接。这个包为公开访问的单实例，需要懒猫系统 1.6.0 或更高版本。 [Ducter 上游](https://github.com/wey-gu/ducter)

## 配对和使用

1. **浏览器**　用微服管理员账号打开 Ducter，选择「使用懒猫管理员账号连接」，再点击「连接此浏览器」。配对成功后会自动打开 Ducter。
2. **手机或 Mac**　从微服应用的「连接设备」入口选择「为另一台设备生成配对码」。在 Ducter 客户端选择连接已有的 Ducter，填入页面上的服务器地址和配对码。每台设备使用独立的配对码，10 分钟内有效。 [Ducter 客户端下载](https://github.com/wey-gu/ducter/releases/latest)
3. **让 Mac 执行任务**　在 Mac 端连接成功后，从「你的设备」启用「让这台 Mac 也做事」，并在这台 Mac 上安装和登录 Codex、Claude Code 等需要的 AI Agent。其他系统的 Worker 安装方式见上游指南。 [上游部署指南](https://github.com/wey-gu/ducter/tree/main/skills/ducter-deploy)

微服上的 Home 在后台保存和同步数据，即使当前没有本机 Agent 也可以配对。启动日志里的 Agent 提示对应 Home 本地的 AI 回复和任务能力。远程 Worker 使用自己机器上的 Agent。

应用数据位于 `/lzcapp/var/home/.ducter`，与旧版使用同一路径。配对设备可在 Ducter 的设备界面撤销。浏览器通过懒猫登录后，附件和保存可使用网盘文件选择器。 [文件选择器文档](https://developer.lazycat.cloud/lazycat-file-picker-auto-intercept.html)

## 打包与更新

- 上游 Linux 二进制依赖 glibc。镜像仓库校验发布包的 SHA256，将二进制装入 Debian 镜像，再验证服务启动和未配对的 API 请求。 [Docker 镜像](https://github.com/dockers-x/ducter)
- 懒猫工作流每 6 小时检查稳定镜像版本，将镜像复制到懒猫仓库并生成 `community.lazycat.app.ducter-v<version>.lpk`，发布到喵喵商店并提交官方商店审核。已有的官方待审版本会按工作流的审核规则处理。 [GitHub Releases](https://github.com/lazycat-contrib/ducter-lzcapp/releases)

商店截图在 [`.github/screenshots`](.github/screenshots)。
