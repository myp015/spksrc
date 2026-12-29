FRPC_BIN="${SYNOPKG_PKGDEST}/bin/frpc"
CONFIG_FILE="${SYNOPKG_PKGVAR}/frpc.toml"

# 保证“先能启动、再进设置页修配置”的体验：
# 若配置里未显式设置 loginFailExit，则插入到文件顶部（TOML 顶层表，避免落入 [[proxies]] 等节内导致启动报错）。
ensure_login_fail_exit_default() {
    [ -f "${CONFIG_FILE}" ] || touch "${CONFIG_FILE}"
    if ! grep -Eq '^[[:space:]]*loginFailExit[[:space:]]*=' "${CONFIG_FILE}"; then
        _tmp="/tmp/frpc.toml.init.$$"
        {
            printf 'loginFailExit = false\n'
            cat "${CONFIG_FILE}"
        } > "${_tmp}" && cat "${_tmp}" > "${CONFIG_FILE}"
        rm -f "${_tmp}"
    fi
}

service_prestart() {
    ensure_login_fail_exit_default
}

SERVICE_COMMAND="${FRPC_BIN} -c ${CONFIG_FILE}"
SVC_BACKGROUND=yes
SVC_WRITE_PID=yes
