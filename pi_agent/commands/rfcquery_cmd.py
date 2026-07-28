"""
RFC Query 命令 - 通过 RFC_READ_TABLE 函数读取 SAP 表数据

RFC_READ_TABLE 的 WA 工作区固定 512 字节，fields='*' 时整行宽度过大触发
DATA_BUFFER_EXCEEDED。当调用方未指定字段（fields='*'）时，本命令自动取表
前 10 个字段，避免溢出。
"""

import json
import os
from argparse import ArgumentParser

from commands.base import Command
from commands.core.sap_sdk import configure_sap_sdk_env

# 配置 SAP NW RFC SDK 环境（必须在 import pyrfc 之前）
configure_sap_sdk_env()

# fields='*' 时默认拉取的字段数上限，控制单行 WA 在 512 字节以内
_DEFAULT_FIELD_LIMIT = 10


class RfcQueryCommand(Command):
    """RFC Query 命令 - 通过 RFC 读取 SAP 表数据"""

    @property
    def name(self) -> str:
        return "rfcquery"

    @property
    def description(self) -> str:
        return "通过 RFC_READ_TABLE 函数读取 SAP 表数据"

    def install_parser(self, parser: ArgumentParser):
        parser.add_argument('table', help='SAP 表名')
        parser.add_argument('--fields', default='*',
                            help='字段列表 (用逗号分隔)，默认 * 取表前 10 个字段')
        parser.add_argument('--where', default=None,
                            help='WHERE 条件 (SQL WHERE 子句)')
        parser.add_argument('--limit', type=int, default=100,
                            help='返回行数限制')
        parser.add_argument('--format', choices=['json', 'csv'], default='json',
                            help='输出格式')

    def execute(self, connection, args) -> int:
        """执行 RFC Query 命令"""
        try:
            from pyrfc import Connection, get_nwrfclib_version
            try:
                get_nwrfclib_version()
            except Exception:
                result = {
                    "success": False,
                    "error": "RFC SDK 未安装，请安装 SAP RFC SDK"
                }
                print(json.dumps(result, ensure_ascii=False))
                return 1

            rfc_conn = Connection(
                ashost=connection._host,
                sysnr=os.getenv('SAP_SYSNR', '00'),
                client=connection._client,
                user=connection._user,
                passwd=connection._password
            )

            try:
                columns, rows = self._query(rfc_conn, args)
            finally:
                rfc_conn.close()

            self._print_result(args, columns, rows)
            return 0

        except ImportError as e:
            result = {
                "success": False,
                "error": f"无法导入 RFC 模块: {e}",
                "hint": "请确保安装了 SAP RFC SDK (pyrfc)"
            }
            print(json.dumps(result, ensure_ascii=False))
            return 1

        except Exception as e:
            result = {
                "success": False,
                "error": str(e)
            }
            print(json.dumps(result, ensure_ascii=False))
            return 1

    def _query(self, rfc_conn, args) -> tuple[list[str], list[dict]]:
        """fields='*' 时自动取表前 10 个字段，避免 WA 溢出。"""
        if args.fields == '*':
            fields_list = self._first_n_fields(rfc_conn, args, _DEFAULT_FIELD_LIMIT)
        else:
            fields_list = [
                {'FIELDNAME': f.strip().upper()}
                for f in args.fields.split(',') if f.strip()
            ]

        params = {
            'QUERY_TABLE': args.table.upper(),
            'DELIMITER': '|',
            'NO_DATA': '',
            'ROWSKIPS': 0,
            'ROWCOUNT': args.limit,
            'FIELDS': fields_list,
        }
        if args.where:
            params['OPTIONS'] = [{'TEXT': args.where}]

        response = rfc_conn.call('RFC_READ_TABLE', **params)
        return self._parse_response(response)

    def _first_n_fields(self, rfc_conn, args, n: int) -> list[dict]:
        """通过 NO_DATA='X' 调用拿到字段元数据，取前 n 个字段名。"""
        meta_params = {
            'QUERY_TABLE': args.table.upper(),
            'DELIMITER': '|',
            'NO_DATA': 'X',
            'ROWSKIPS': 0,
            'ROWCOUNT': 0,
        }
        if args.where:
            meta_params['OPTIONS'] = [{'TEXT': args.where}]
        meta_response = rfc_conn.call('RFC_READ_TABLE', **meta_params)
        fields = meta_response.get('FIELDS', [])[:n]
        return [{'FIELDNAME': f.get('FIELDNAME', '')} for f in fields]

    @staticmethod
    def _parse_response(response: dict) -> tuple[list[str], list[dict]]:
        """拆分 WA 行（按 | 分隔）并按 FIELDS 顺序对齐成 dict。"""
        columns = [f.get('FIELDNAME', '') for f in response.get('FIELDS', [])]
        rows: list[dict] = []
        for row in response.get('DATA', []):
            line = row.get('WA', '')
            values = line.split('|')
            row_dict = {}
            for i, col in enumerate(columns):
                if i < len(values):
                    row_dict[col] = values[i].strip()
            rows.append(row_dict)
        return columns, rows

    def _print_result(self, args, columns: list[str], rows: list[dict]) -> None:
        if args.format == 'json':
            result = {
                "success": True,
                "table": args.table,
                "columns": columns,
                "rows": rows,
                "count": len(rows)
            }
            print(json.dumps(result, ensure_ascii=False, indent=2))
        else:
            if columns:
                print(','.join(columns))
            for row in rows:
                print(','.join((row.get(c, '') or '').strip() for c in columns))
