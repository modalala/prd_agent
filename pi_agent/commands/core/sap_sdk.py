"""SAP NW RFC SDK 环境配置助手。

统一解析项目本地 nwrfcsdk 的根目录，设置 SAPNWRFC_HOME 与 PATH，
确保 pyrfc 的 _cyrfc 原生扩展能正确加载 SAP NW RFC SDK 库。

只使用项目本地 SDK，不考虑系统级 SDK。SDK 路径优先级：
1. .env 中的 SAP_NWRFCSDK_HOME（相对路径按项目根解析）
2. 项目默认 <project_root>/nwrfcsdk/nwrfcsdk

跨平台：Windows 找 sapnwrfc.dll，Linux 找 libsapnwrfc.so，macOS 找
libsapnwrfc.dylib。Docker 镜像中 SDK 安装在 /opt/sap/nwrfcsdk，通过
SAP_NWRFCSDK_HOME 环境变量注入。
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# sap_sdk.py 位于 pi_agent/commands/core/sap_sdk.py
# parent: core -> parent: commands -> parent: pi_agent -> parent: 项目根
_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
_DEFAULT_SDK_ROOT = _PROJECT_ROOT / "nwrfcsdk" / "nwrfcsdk"


def _sdk_lib_filename() -> str:
    """返回当前平台对应的 SAP NW RFC SDK 主库文件名。"""
    if sys.platform == "win32":
        return "sapnwrfc.dll"
    if sys.platform == "darwin":
        return "libsapnwrfc.dylib"
    return "libsapnwrfc.so"  # Linux 及其他 Unix


def resolve_sap_nwrfc_home() -> Path | None:
    """返回有效的 SDK 根目录（包含 lib/<sdk_lib>），找不到返回 None。"""
    lib_name = _sdk_lib_filename()
    candidates: list[Path] = []
    env_path = os.getenv("SAP_NWRFCSDK_HOME")
    if env_path:
        p = Path(env_path)
        if not p.is_absolute():
            p = (_PROJECT_ROOT / p).resolve()
        candidates.append(p)
    candidates.append(_DEFAULT_SDK_ROOT)

    for root in candidates:
        if (root / "lib" / lib_name).exists():
            return root
    return None


def configure_sap_sdk_env() -> Path | None:
    """设置 SAPNWRFC_HOME 与 PATH。强制覆盖系统已有的 SAPNWRFC_HOME。

    幂等：重复调用安全。返回生效的 SDK 根目录，失败返回 None。
    """
    root = resolve_sap_nwrfc_home()
    if root is None:
        return None
    os.environ["SAPNWRFC_HOME"] = str(root)
    lib_dir = str(root / "lib")
    current_path = os.environ.get("PATH", "")
    parts = current_path.split(os.pathsep)
    if lib_dir not in parts:
        os.environ["PATH"] = lib_dir + os.pathsep + current_path
    # Python 3.8+ 扩展模块依赖 DLL 必须通过 add_dll_directory 注册，
    # 单纯 PATH 在 Windows 10+ SafeDllSearchMode 下不足以让 _cyrfc.pyd 找到 sapnwrfc.dll
    add_dll_directory = getattr(os, "add_dll_directory", None)
    if add_dll_directory is not None:
        try:
            add_dll_directory(lib_dir)
        except (OSError, FileNotFoundError):
            pass
    return root
