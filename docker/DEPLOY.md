# PRD Agent Docker 部署指南

目标环境：Windows Server + Docker（Docker Desktop for Windows 或 Docker on Windows Server）。
容器基础镜像：`node:20-alpine`（Linux 容器）。

## 一、部署架构

```
┌──────────────────────────────────────────────────────────┐
│  Windows Server                                          │
│                                                          │
│  浏览器 ──► :8080 ──► ┌────────────────────────────┐    │
│                       │  Docker Container          │    │
│                       │  ┌──────────────────────┐  │    │
│                       │  │ nginx :80            │  │    │
│                       │  │  - 静态前端 dist     │  │    │
│                       │  │  - /api 反代 → :3000 │  │    │
│                       │  │  - SSE 长连接        │  │    │
│                       │  └─────────┬────────────┘  │    │
│                       │            │               │    │
│                       │  ┌─────────▼────────────┐  │    │
│                       │  │ supervisord           │  │    │
│                       │  │  ├─ Hono server :3000 │  │    │
│                       │  │  └─ nginx             │  │    │
│                       │  └─────────────────────┘  │    │
│                       │                            │    │
│                       │  SDK: /opt/sap/nwrfcsdk   │    │
│                       │  日志: /app/logs          │    │
│                       │  输出: /app/pi_agent/output│   │
│                       └────────────────────────────┘    │
│                                                          │
│  SAP 服务器 (172.18.29.19) ◄─── RFC / ADT HTTP ─────────┘
└──────────────────────────────────────────────────────────┘
```

| 宿主端口 | 容器端口 | 用途 |
|----------|----------|------|
| 8080 | 80 | nginx 入口（前端 + API 反代） |
| - | 3000 | Hono server（仅容器内部访问） |

## 二、前置条件

### 1. Windows Server 安装 Docker

- 推荐方案：Docker Desktop for Windows（WSL2 后端）
- 备选方案：Docker on Windows Server（原生，需启用 Linux 容器模式）

验证：

```powershell
docker version
docker compose version
```

### 2. 必备文件清单

部署前确认这些文件在项目根目录：

| 文件 | 必须 | 说明 |
|------|------|------|
| `Dockerfile` | ✅ | 主构建文件 |
| `docker-compose.yml` | ✅ | 编排配置 |
| `.dockerignore` | ✅ | 排除无关文件 |
| `docker/nginx.conf` | ✅ | nginx 配置 |
| `docker/supervisord.conf` | ✅ | 进程守护配置 |
| `docker/start-server.sh` | ✅ | 容器入口脚本 |
| `nwrfcsdk_linux/nwrfcsdk-64/lib/libsapnwrfc.so` | ✅ | **Linux 版** SAP NW RFC SDK |
| `pi_agent/.env` | ✅ | SAP 凭据 + DeepSeek API Key |
| `web/` `server/` `pi_agent/` | ✅ | 源码 |

⚠️ `nwrfcsdk/`（Windows 版 SDK，含 `.dll`）**不能**用于 Docker，Linux 容器无法加载 PE 格式 DLL。必须用 `nwrfcsdk_linux/`。

### 3. `.env` 配置

位置：`pi_agent/.env`。最小配置：

```env
# SAP 连接
SAP_HOST=172.18.29.19
SAP_CLIENT=300
SAP_USER=K027566
SAP_PASSWORD=your-password
SAP_PORT=8000
SAP_SSL=no
SAP_SYSNR=00

# DeepSeek
DEEPSEEK_API_KEY=sk-xxxxxxxx
DEEPSEEK_MODEL=deepseek/deepseek-v4-flash

# SDK 路径（docker-compose 会用 environment 覆盖为 /opt/sap/nwrfcsdk）
# 本地 Windows 开发时用此路径
SAP_NWRFCSDK_HOME=E:/code/prd_agent/nwrfcsdk/nwrfcsdk
```

⚠️ `.env` 必须是 **LF 行尾**（不要 CRLF），否则值会带 `\r`。
⚠️ `.env` 已在 `.gitignore` 中，不会提交；docker-compose 通过 `env_file` 读取后注入容器。

## 三、启动命令

### 1. 首次部署（含构建）

```powershell
cd E:\code\prd_agent
docker compose up -d --build
```

- `--build`：构建镜像（首次或 Dockerfile 变更后必须加）
- `-d`：后台运行
- 首次构建 5-15 分钟（拉镜像 + npm ci + apk 装系统依赖）

### 2. 日常启动（镜像已构建）

```powershell
docker compose up -d
```

### 3. 查看状态与日志

```powershell
# 容器状态
docker compose ps

# 实时日志
docker compose logs -f prd-agent

# 仅看最近 100 行
docker compose logs --tail 100 prd-agent
```

`start-server.sh` 启动时会打印环境摘要：

```
[start-server] Initializing PRD Agent container...
[start-server] SAP NW RFC SDK lib found at /opt/sap/nwrfcsdk/lib/libsapnwrfc.so
[start-server] env: SAP_HOST=172.18.29.19, SAP_CLIENT=300, SAP_USER=K027566
[start-server] env: SAP_NWRFCSDK_HOME=/opt/sap/nwrfcsdk
[start-server] env: DEEPSEEK_API_KEY=<set>
[start-server] Starting supervisord...
```

## 四、验证部署

### 1. 健康检查

```powershell
# 容器内部
docker compose exec prd-agent curl -s http://localhost:3000/health
# 期望: {"status":"ok"}

# 宿主机访问 nginx
curl http://localhost:8080/health
# 期望: {"status":"ok"}
```

### 2. 浏览器访问

```
http://<服务器IP>:8080/
```

应看到聊天界面，可发起对话。

### 3. SAP 工具自测（容器内）

```powershell
# 进入容器
docker compose exec prd-agent sh

# 测试 CLI 读取程序
cd /app/pi_agent
python cli.py program ZSDR079

# 测试 RFC 查询
python cli.py rfcquery KNA1 --fields KUNNR,NAME1 --limit 5
```

## 五、运维命令

```powershell
# 停止
docker compose stop

# 启动（已存在容器）
docker compose start

# 重启
docker compose restart

# 停止并删除容器（保留镜像和数据卷）
docker compose down

# 完全清理（含镜像）
docker compose down --rmi local

# 重新构建镜像（代码变更后）
docker compose build --no-cache

# 进入容器
docker compose exec prd-agent sh

# 查看资源占用
docker stats prd-agent
```

## 六、数据持久化

| 数据卷 | 容器路径 | 用途 |
|--------|----------|------|
| `prd-agent-output` | `/app/pi_agent/output` | SAP 程序/函数源码下载产物 |
| `prd-agent-logs` | `/app/logs` | nginx、server、supervisord 日志 |

查看卷内容：

```powershell
docker volume inspect prd-agent-output
docker run --rm -v prd-agent-output:/data alpine ls -la /data
docker run --rm -v prd-agent-logs:/data alpine tail -f /data/server.out.log
```

## 七、常见问题排查

### 1. 容器启动失败 / 反复重启

```powershell
docker compose logs prd-agent | tail -50
```

常见原因：
- `start-server.sh` 没有执行权限 → 在构建时 `chmod +x` 已处理
- 环境变量缺失 → 检查 `.env`
- 端口被占 → `netstat -ano | findstr :8080`

### 2. SAP 连接失败

```powershell
# 容器能否访问 SAP 服务器
docker compose exec prd-agent sh -c "wget -qO- http://172.18.29.19:8000 || echo 'unreachable'"
```

如果容器访问不到 SAP 内网 IP，可能需要：
- 改用 `network_mode: host`（仅在 Linux 主机有效）
- 或在 `docker-compose.yml` 加 `extra_hosts`
- 或检查 Windows 防火墙是否放行 Docker NAT

### 3. `rfcquery` 报 "RFC SDK 未安装"

```powershell
docker compose exec prd-agent sh -c "ls /opt/sap/nwrfcsdk/lib/libsapnwrfc.so"
docker compose exec prd-agent python -c "from pyrfc import get_nwrfclib_version; print(get_nwrfclib_version())"
```

如果第二条报 `ModuleNotFoundError: No module named 'pyrfc'`，说明构建时 `pyrfc` 安装失败（alpine + Python 3.11+ 常见）。这是 Dockerfile 用 `|| echo` 兜底导致的，影响范围仅限于 `rfcquery` 命令，下载程序/函数仍可用。

### 4. 前端加载白屏

```powershell
# 确认前端 dist 已构建进镜像
docker compose exec prd-agent ls /app/web/dist
# 应有 index.html、assets/ 目录
```

### 5. SSE 流式响应断开

检查 nginx 配置（`docker/nginx.conf`）中 `location /api/` 块：

```nginx
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 86400s;
```

这三行必须存在，否则 nginx 会缓冲 SSE 流导致前端收不到实时响应。

### 6. `.env` 是 CRLF 导致 SAP host 带 `\r`

```powershell
# 检查
docker compose exec prd-agent sh -c "echo -n $SAP_HOST | xxd | tail -1"
# 如果末尾出现 0d，就是 CRLF

# 修复（在 Windows 宿主机 PowerShell）
(Get-Content pi_agent/.env -Raw) -replace "`r`n", "`n" | Set-Content -NoNewline pi_agent/.env -Encoding utf8
```

## 八、端口变更

默认宿主端口 `8080`。如需修改，编辑 `docker-compose.yml`：

```yaml
ports:
  - "9080:80"   # 改成你想要的宿主端口
```

然后：

```powershell
docker compose up -d
```

## 九、更新部署（代码变更后）

```powershell
# 拉最新代码
git pull

# 重新构建并启动
docker compose up -d --build

# 清理旧镜像
docker image prune -f
```

## 十、回滚

```powershell
# 查看历史镜像
docker images prd-agent

# 如果还保留旧 tag，例如 prd-agent:v1.0
docker compose down
# 改 docker-compose.yml 的 image: prd-agent:v1.0
docker compose up -d
```

## 附：关键文件位置

| 路径（容器内） | 说明 |
|-----------------|------|
| `/app/web/dist` | 前端构建产物 |
| `/app/server/src` | Hono server 源码 |
| `/app/pi_agent` | Agent 模块 + CLI |
| `/app/pi_agent/.env` | **不存在**（通过 env_file 注入，不挂载文件） |
| `/opt/sap/nwrfcsdk` | SAP NW RFC SDK（Linux 版） |
| `/etc/nginx/http.d/default.conf` | nginx 配置 |
| `/etc/supervisord.conf` | supervisord 配置 |
| `/app/docker/start-server.sh` | 容器入口脚本 |
| `/app/logs/` | 所有服务日志 |
