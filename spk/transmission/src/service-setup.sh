
CFG_FILE="${SYNOPKG_PKGVAR}/settings.json"
TRANSMISSION="${SYNOPKG_PKGDEST}/bin/transmission-daemon"
export TMP_DIR="${SYNOPKG_PKGTMP}"
if [ -d "${SYNOPKG_PKGDEST}/share/transmission/public_html" ]; then
    export TRANSMISSION_WEB_HOME="${SYNOPKG_PKGDEST}/share/transmission/public_html"
elif [ -d "${SYNOPKG_PKGDEST}/share/transmission/web" ]; then
    export TRANSMISSION_WEB_HOME="${SYNOPKG_PKGDEST}/share/transmission/web"
fi

SERVICE_COMMAND="${TRANSMISSION} --config-dir ${SYNOPKG_PKGVAR} --pid-file ${PID_FILE} --logfile ${LOG_FILE}"

service_postinst ()
{
    if [ "${SYNOPKG_PKG_STATUS}" = "INSTALL" ]; then
        # Define managed functions and folders
        TXN_FUNCTS=("complete" "incomplete" "watch")
        TXN_FOLDRS=("complete" "incomplete" "watch-transmission")
        TXN_PATHS=()

        # Create the managed folders
        for item in "${TXN_FOLDRS[@]}"; do
            folder="${SHARE_PATH}/$item"
            mkdir -p "$folder"
            TXN_PATHS+=("$folder")
        done

        # Edit the configuration according to the wizard
        sed -e "s|@username@|${wizard_username:=admin}|g" \
            -e "s|@password@|${wizard_password:=admin}|g" \
            -i "${CFG_FILE}"

        i=0
        while [ $i -lt ${#TXN_FUNCTS[@]} ]; do
            if [ "${TXN_FUNCTS[$i]}" = "complete" ]; then
                sed -e "s|@download_dir@|${TXN_PATHS[$i]}|g" -i "${CFG_FILE}"
            else
                sed -e "s|@${TXN_FUNCTS[$i]}_dir_enabled@|true|g" \
                    -e "s|@${TXN_FUNCTS[$i]}_dir@|${TXN_PATHS[$i]}|g" \
                    -i "${CFG_FILE}"
            fi
            i=$((i+1))
        done
    fi
}
