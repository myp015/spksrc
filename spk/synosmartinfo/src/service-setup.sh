service_postinst() {
    mkdir -p "${SYNOPKG_PKGDEST}/ui/result"
    chmod 0755 "${SYNOPKG_PKGDEST}/ui/result" 2>/dev/null || true

    HELPER="${SYNOPKG_PKGDEST}/bin/helper/smartinfo-helper.$(uname -m)"
    if [ -u "${HELPER}" ] && [ -x "${HELPER}" ]; then
        "${HELPER}" selfheal >/dev/null 2>&1 || true
    fi
}

service_postupgrade() {
    service_postinst
}
