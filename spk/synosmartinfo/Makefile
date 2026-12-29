SPK_NAME = Synosmartinfo
SPK_VERS = 2.0.8
SPK_REV = 3
SPK_ICON = src/PACKAGE_ICON_256.PNG
LICENSE_FILE = src/LICENSE

REQUIRED_MIN_DSM = 7.0

MAINTAINER = PeterSuh-Q3
MAINTAINER_URL = https://github.com/PeterSuh-Q3
DISABLE_GITHUB_MAINTAINER = 1
DISPLAY_NAME = Syno Smart Info
DESCRIPTION = Synology Smart Info — a DSM floating-panel app for monitoring disk S.M.A.R.T. health, adapted from scripts originally created by 007revad.
HOMEPAGE = https://github.com/PeterSuh-Q3/SynoSmartInfo
LICENSE = MIT

STARTABLE = no
SERVICE_USER = auto
SERVICE_SETUP = src/service-setup.sh

DSM_UI_DIR = ui
DSM_APP_NAME = PeterSuh.SynoSmartInfo.AppInstance

CONF_DIR = $(WORK_DIR)/generated-conf
COPY_TARGET = synosmartinfo_copy

include ../../mk/spksrc.spk.mk

ifneq ($(filter $(ARCH),$(x64_ARCHS) x64 x86_64),)
HELPER_ARCH = x86_64
else ifneq ($(filter $(ARCH),$(ARMv8_ARCHS) aarch64),)
HELPER_ARCH = aarch64
else
HELPER_ARCH = $(ARCH)
endif

.PHONY: synosmartinfo_copy
synosmartinfo_copy:
	@install -d -m 755 $(STAGING_DIR)
	@install -d -m 755 $(STAGING_DIR)/bin
	@install -m 755 src/bin/syno_smart_info.sh $(STAGING_DIR)/bin/syno_smart_info.sh
	@install -d -m 755 $(STAGING_DIR)/bin/helper
	@env $(ENV) sh -c 'CC_BIN="$${CC:-$(WORK_DIR)/../../../toolchain/syno-$(ARCH)-$(TCVERSION)/work/$(TC_TARGET)/bin/$(TC_PREFIX)gcc}"; "$$CC_BIN" -O2 -Wall -Wextra -o "$(STAGING_DIR)/bin/helper/smartinfo-helper.$(HELPER_ARCH)" src/helper/smartinfo-helper.c'
	@chmod 0755 $(STAGING_DIR)/bin/helper/smartinfo-helper.$(HELPER_ARCH)
	@install -d -m 755 $(STAGING_DIR)/ui
	@cp -rf src/ui/* $(STAGING_DIR)/ui/
	@chmod 0755 $(STAGING_DIR)/ui/api.cgi
	@install -d -m 755 $(STAGING_DIR)/ui/result
	@install -d -m 755 $(WORK_DIR)/generated-conf
	@printf '{\n  "defaults": { "run-as": "package" },\n  "tool": [\n    {\n      "relpath": "bin/syno_smart_info.sh",\n      "user": "root",\n      "group": "package",\n      "permission": "0555"\n    },\n    {\n      "relpath": "bin/helper/smartinfo-helper.%s",\n      "user": "root",\n      "group": "package",\n      "permission": "6550"\n    }\n  ]\n}\n' "$(HELPER_ARCH)" > $(WORK_DIR)/generated-conf/privilege
