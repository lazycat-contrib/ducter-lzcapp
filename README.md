# Ducter for LazyCat

Ducter Home 在懒猫微服后台运行，集中保存对话、任务和设备状态。浏览器、手机与 Worker 通过 Ducter 自带的一次性配对码连接。这个包为公开访问的单实例，需要懒猫系统 1.6.0 或更高版本。 [Ducter 上游](https://github.com/wey-gu/ducter)

## 配对和使用

1. 启动应用，在应用容器里执行 `ducter pair`。开发或部署时，也可在本仓库运行 `lzc-cli project exec -w / -t false -- ducter pair`。
2. 在浏览器或 Ducter 手机端打开配对链接，或手动输入微服上显示的应用 HTTPS 地址和配对码。每个配对码可使用一次，10 分钟内有效。
3. 在另一台电脑上安装 Ducter，并生成独立的配对码，运行 `ducter worker <应用 HTTPS 地址> --code <配对码>`。在这台电脑安装并登录 Codex、Claude Code 等所需 Agent，再从 Ducter 界面选择它执行任务。
4. 如需让 Home 上的 Ducter 直接回复聊天，可在界面填写支持的模型 API Key。Ducter 会在需要时准备 pi 的运行环境。 [上游部署指南](https://github.com/wey-gu/ducter/tree/main/skills/ducter-deploy)

应用数据位于 `/lzcapp/var/home/.ducter`，与旧版使用同一路径。配对设备可在 Ducter 的设备界面撤销。浏览器通过懒猫登录后，附件和保存可使用网盘文件选择器。 [文件选择器文档](https://developer.lazycat.cloud/lazycat-file-picker-auto-intercept.html)

## 打包与更新

- 上游 Linux 二进制依赖 glibc。镜像仓库校验发布包的 SHA256，将二进制装入 Debian 镜像，再验证服务启动和未配对的 API 请求。 [Docker 镜像](https://github.com/dockers-x/ducter)
- 懒猫工作流每 6 小时检查稳定镜像版本，将镜像复制到懒猫仓库并生成 `community.lazycat.app.ducter-v<version>.lpk`，发布到喵喵商店并提交官方商店审核。已有的官方待审版本会按工作流的审核规则处理。 [GitHub Releases](https://github.com/lazycat-contrib/ducter-lzcapp/releases)

商店截图在 [`.github/screenshots`](.github/screenshots)。
