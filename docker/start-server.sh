#!/bin/sh
# ============================================
# PRD Agent 容器启动脚本
# 1. 创建运行时目录
# 2. 校验关键环境变量
# 3. 校验 SAP NW RFC SDK
# 4. exec supervisord
# ============================================
set -e

LOG_PREFIX="[start-server]"

echo "$LOG_PREFIX Initializing PRD Agent container..."

# 运行时目录
mkdir -p /app/pi_agent/output /app/logs /run/nginx /tmp/nginx

# nginx 运行目录权限（alpine 下 nginx 用户为 nginx）
chown -R nginx:nginx /run/nginx /tmp/nginx 2>/dev/null || true
chmod -R 0755 /run/nginx /tmp/nginx 2>/dev/null || true

# 关键环境变量校验
if [ -z "$SAP_HOST" ]; then
    echo "$LOG_PREFIX WARN: SAP_HOST not set - SAP tools will fail at runtime"
fi
if [ -z "$DEEPSEEK_API_KEY" ]; then
    echo "$LOG_PREFIX WARN: DEEPSEEK_API_KEY not set - Agent will fail to call LLM"
fi

# SDK 库文件路径（与 sap_sdk.py 跨平台逻辑保持一致）
if [ -f /opt/sap/nwrfcsdk/lib/libsapnwrfc.so ]; then
    echo "$LOG_PREFIX SAP NW RFC SDK lib found at /opt/sap/nwrfcsdk/lib/libsapnwrfc.so"
else
    echo "$LOG_PREFIX WARN: libsapnwrfc.so not found - rfcquery command will be unavailable"
fi

# 环境变量摘要（敏感字段不打印明文）
echo "$LOG_PREFIX env: SAP_HOST=${SAP_HOST:-<unset>}, SAP_CLIENT=${SAP_CLIENT:-<unset>}, SAP_USER=${SAP_USER:-<unset>}"
echo "$LOG_PREFIX env: SAP_NWRFCSDK_HOME=${SAP_NWRFCSDK_HOME:-<unset>}"
echo "$LOG_PREFIX env: DEEPSEEK_API_KEY=${DEEPSEEK_API_KEY:+<set>}${DEEPSEEK_API_KEY:-<unset>}"
echo "$LOG_PREFIX env: PYTHONPATH=${PYTHONPATH:-<unset>}, PORT=${PORT:-3000}"

echo "$LOG_PREFIX Starting supervisord..."
exec supervisord -c /etc/supervisord.conf
